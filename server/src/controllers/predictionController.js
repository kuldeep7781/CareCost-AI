const ML_API_URL = process.env.ML_API_URL || "http://127.0.0.1:8000";

export const createPrediction = async (req, res, next) => {
  try {
    const response = await fetch(`${ML_API_URL}/predict`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(req.body)
    });

    const responseBody = await response.json().catch(() => ({
      message: "The prediction service returned an unreadable response."
    }));

    return res.status(response.status).json(responseBody);
  } catch (error) {
    return res.status(503).json({
      message: "Prediction service is unavailable. Check the FastAPI server."
    });
  }
};
