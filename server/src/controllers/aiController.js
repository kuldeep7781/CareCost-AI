import Episode from "../models/Episode.js";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function buildEpisodeContext(episodes) {
  const total = episodes.length;

  if (!total) {
    return { total_episodes: 0, note: "No saved episodes available." };
  }

  const sum = (field) =>
    episodes.reduce((acc, ep) => acc + Number(ep[field] || 0), 0);

  const statuses = {};
  const categories = {};

  episodes.forEach((ep) => {
    const status = ep.status || "Unknown";
    const category = ep.treatment_category || "Unknown";
    statuses[status] = (statuses[status] || 0) + 1;
    categories[category] = (categories[category] || 0) + 1;
  });

  return {
    total_episodes: total,
    average_predicted_cost: Number((sum("predicted_cost") / total).toFixed(2)),
    average_actual_cost: Number((sum("actual_cost") / total).toFixed(2)),
    average_deviation_percentage: Number(
      (sum("deviation_percentage") / total).toFixed(2),
    ),
    status_counts: statuses,
    treatment_category_counts: categories,
    recent_episodes: episodes.slice(0, 15).map((ep) => ({
      treatment_category: ep.treatment_category,
      complexity: ep.complexity,
      region: ep.region,
      predicted_cost: ep.predicted_cost,
      actual_cost: ep.actual_cost,
      deviation_percentage: ep.deviation_percentage,
      status: ep.status,
    })),
  };
}

async function requestWithTimeout(url, options, timeoutMs = 45000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

async function callGemini(prompt) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("Gemini key not configured");

  const model = process.env.GEMINI_MODEL || "gemini-flash-latest";
  const delays = [2000, 4000, 8000];

  for (let attempt = 0; attempt <= delays.length; attempt++) {
    try {
      const response = await requestWithTimeout(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": key,
          },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.3, maxOutputTokens: 2048 },
          }),
        },
      );

      const data = await response.json().catch(() => ({}));

      if (response.ok) {
        const answer = data?.candidates?.[0]?.content?.parts
          ?.map((part) => part.text || "")
          .join("")
          .trim();

        if (answer) return { answer, provider: "Gemini", model };
        throw new Error("Gemini returned an empty response");
      }

      const error = data?.error?.message || `HTTP ${response.status}`;
      console.error("Gemini error:", response.status, error);

      if (![429, 500, 502, 503, 504].includes(response.status)) {
        throw new Error(`Gemini: ${error}`);
      }
    } catch (error) {
      console.error("Gemini attempt failed:", error.message);
    }

    if (attempt < delays.length) await sleep(delays[attempt]);
  }

  throw new Error("Gemini unavailable after retries");
}

async function callGroq(prompt) {
  const key = process.env.GROQ_API_KEY;
  if (!key) throw new Error("Groq key not configured");

  const model = process.env.GROQ_MODEL || "openai/gpt-oss-20b";

  const response = await requestWithTimeout(
    "https://api.groq.com/openai/v1/chat/completions",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model,
        messages: [
          {
            role: "system",
            content:
              "You are CareCost Insights AI Assistant. Use only supplied data. Never invent statistics. Do not provide medical advice. The records are synthetic.",
          },
          { role: "user", content: prompt },
        ],
        temperature: 0.3,
        max_tokens: 2048,
      }),
    },
  );

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data?.error?.message || `Groq HTTP ${response.status}`);
  }

  const answer = data?.choices?.[0]?.message?.content?.trim();

  if (!answer) throw new Error("Groq returned an empty response");

  return { answer, provider: "Groq", model };
}

async function callOpenRouter(prompt) {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new Error("OpenRouter key not configured");

  const model = process.env.OPENROUTER_MODEL || "openrouter/free";

  const response = await requestWithTimeout(
    "https://openrouter.ai/api/v1/chat/completions",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
        "HTTP-Referer": "http://localhost:5173",
        "X-Title": "CareCost Insights",
      },
      body: JSON.stringify({
        model,
        messages: [
          {
            role: "system",
            content:
              "You are CareCost Insights AI Assistant. Use only supplied data. Never invent statistics. Do not provide medical advice. The records are synthetic.",
          },
          { role: "user", content: prompt },
        ],
        temperature: 0.3,
        max_tokens: 2048,
      }),
    },
  );

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      data?.error?.message || `OpenRouter HTTP ${response.status}`,
    );
  }

  const answer = data?.choices?.[0]?.message?.content?.trim();

  if (!answer) throw new Error("OpenRouter returned an empty response");

  return {
    answer,
    provider: "OpenRouter",
    model: data.model || model,
  };
}

export const chatWithAssistant = async (req, res) => {
  const message =
    typeof req.body?.message === "string" ? req.body.message.trim() : "";

  if (!message) {
    return res.status(400).json({ message: "Enter a question." });
  }

  if (message.length > 2000) {
    return res.status(400).json({ message: "Question is too long." });
  }

  try {
    const episodes = await Episode.find()
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    const context = buildEpisodeContext(episodes);

    const prompt = `
You are CareCost Insights AI Assistant.

Explain healthcare episode cost analytics in clear, concise language.

Rules:
- Use only the supplied application data for statistics.
- Never invent numbers or trends.
- Use INR for costs.
- Do not provide diagnosis or treatment recommendations.
- These are synthetic educational records, not real patient data.
- Distinguish observed facts from possible explanations.

User role: ${req.user.role}

Application data:
${JSON.stringify(context, null, 2)}

User question:
${message}
`;

    const providers = [
      ["Gemini", callGemini],
      ["Groq", callGroq],
      ["OpenRouter", callOpenRouter],
    ];

    const failures = [];

    for (const [name, providerCall] of providers) {
      try {
        console.log(`Trying AI provider: ${name}`);

        const result = await providerCall(prompt);

        console.log(
          `AI response generated by ${result.provider}: ${result.model}`,
        );

        return res.json({
          answer: result.answer,
          provider: result.provider,
          model: result.model,
          context_episode_count: context.total_episodes,
        });
      } catch (error) {
        console.error(`${name} failed:`, error.message);
        failures.push(`${name}: ${error.message}`);
      }
    }

    return res.status(503).json({
      message: "All configured AI providers are unavailable. Please retry.",
      errors: failures,
    });
  } catch (error) {
    console.error("AI Assistant controller error:", error);

    return res.status(500).json({
      message: "Unable to process the AI Assistant request.",
    });
  }
};
