import { useState } from "react";
import { Bot, Send, Loader2, Sparkles, Trash2 } from "lucide-react";
import { sendAiMessage } from "../services/api";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

const suggestions = [
  "Summarize the current episode cost performance.",
  "How many episodes are over budget, and what does that mean?",
  "Which treatment category has the most recorded episodes?",
  "Explain average cost deviation in simple terms.",
];

export default function AIAssistant() {
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      content:
        "Hello! I can analyse the saved episode-cost records, explain budget deviations, and summarize trends. What would you like to know?",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event) => {
    event?.preventDefault();
    const question = input.trim();
    if (!question || loading) return;

    setMessages((previous) => [
      ...previous,
      { role: "user", content: question },
    ]);
    setInput("");
    setError("");
    setLoading(true);

    try {
      const result = await sendAiMessage(question);
      setMessages((previous) => [
        ...previous,
        {
          role: "assistant",
          content: result.answer,
          model: result.model,
          episodeCount: result.context_episode_count,
        },
      ]);
    } catch (requestError) {
      setError(
        requestError?.response?.data?.message ||
          "Unable to reach the AI Assistant. Check the Express server and Gemini configuration.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div className="rounded-2xl bg-gradient-to-r from-violet-700 to-blue-700 p-6 text-white">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-white/15 p-3">
            <Bot size={28} />
          </div>
          <div>
            <h2 className="text-2xl font-bold">CareCost AI Assistant</h2>
            <p className="mt-1 text-sm text-violet-100">
              Ask questions about your saved episode-cost data.
            </p>
          </div>
        </div>
        <p className="mt-4 max-w-3xl text-sm text-violet-100">
          Gemini analyses up to the latest 100 stored synthetic episodes. It
          provides operational analytics, not medical advice.
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b px-5 py-4">
          <div className="flex items-center gap-2 font-semibold text-slate-800">
            <Sparkles size={18} className="text-violet-600" /> Conversation
          </div>
          <button
            type="button"
            onClick={() => {
              setMessages([
                {
                  role: "assistant",
                  content:
                    "Conversation cleared. What would you like to analyse?",
                },
              ]);
              setError("");
            }}
            className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-500 hover:bg-slate-100"
          >
            <Trash2 size={16} /> Clear
          </button>
        </div>

        <div className="max-h-[520px] min-h-[300px] space-y-4 overflow-y-auto p-5">
          {messages.map((message, index) => (
            <div
              key={index}
              className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[90%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-6 ${
                  message.role === "user"
                    ? "bg-blue-600 text-white"
                    : "border border-slate-200 bg-slate-50 text-slate-800"
                }`}
              >
                {
                  <ReactMarkdown
                    remarkPlugins={[remarkGfm]}
                    components={{
                      h1: ({ children }) => (
                        <h1 className="mb-3 mt-4 text-xl font-bold">
                          {children}
                        </h1>
                      ),
                      h2: ({ children }) => (
                        <h2 className="mb-2 mt-4 text-lg font-bold">
                          {children}
                        </h2>
                      ),
                      h3: ({ children }) => (
                        <h3 className="mb-2 mt-3 font-semibold">{children}</h3>
                      ),
                      p: ({ children }) => (
                        <p className="mb-3 leading-7">{children}</p>
                      ),
                      ul: ({ children }) => (
                        <ul className="mb-3 list-disc space-y-1 pl-6">
                          {children}
                        </ul>
                      ),
                      ol: ({ children }) => (
                        <ol className="mb-3 list-decimal space-y-1 pl-6">
                          {children}
                        </ol>
                      ),
                      li: ({ children }) => <li>{children}</li>,
                      strong: ({ children }) => (
                        <strong className="font-bold text-slate-900">
                          {children}
                        </strong>
                      ),
                      table: ({ children }) => (
                        <div className="mb-4 overflow-x-auto">
                          <table className="w-full border-collapse text-left text-sm">
                            {children}
                          </table>
                        </div>
                      ),
                      th: ({ children }) => (
                        <th className="border bg-slate-100 px-3 py-2 font-semibold">
                          {children}
                        </th>
                      ),
                      td: ({ children }) => (
                        <td className="border px-3 py-2">{children}</td>
                      ),
                      code: ({ children }) => (
                        <code className="rounded bg-slate-200 px-1 py-0.5 text-sm">
                          {children}
                        </code>
                      ),
                    }}
                  >
                    {message.content}
                  </ReactMarkdown>
                }
                {message.role === "assistant" && message.model && (
                  <div className="mt-2 border-t border-slate-200 pt-2 text-xs text-slate-400">
                    {message.model} · Context: {message.episodeCount} episodes
                  </div>
                )}
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex items-center gap-2 text-sm text-slate-500">
              <Loader2 size={17} className="animate-spin" /> Analysing episode
              data...
            </div>
          )}
        </div>

        {error && (
          <div
            role="alert"
            className="mx-5 mb-3 rounded-lg bg-red-50 p-3 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        <div className="border-t p-5">
          <div className="mb-3 flex flex-wrap gap-2">
            {suggestions.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                disabled={loading}
                onClick={() => {
                  setInput(suggestion);
                }}
                className="rounded-full border border-slate-200 px-3 py-2 text-left text-xs text-slate-600 hover:border-violet-300 hover:bg-violet-50 disabled:opacity-50"
              >
                {suggestion}
              </button>
            ))}
          </div>
          <form onSubmit={submit} className="flex gap-2">
            <input
              value={input}
              onChange={(event) => setInput(event.target.value)}
              maxLength={2000}
              placeholder="Ask about episode costs, budget overruns, or trends..."
              className="min-w-0 flex-1 rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-violet-500"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-3 text-sm font-medium text-white hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? (
                <Loader2 size={17} className="animate-spin" />
              ) : (
                <Send size={17} />
              )}
              Send
            </button>
          </form>
          <p className="mt-2 text-xs text-slate-400">
            Do not enter personal or confidential patient information.
          </p>
        </div>
      </div>
    </div>
  );
}
