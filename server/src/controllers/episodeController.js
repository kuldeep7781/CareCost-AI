
import Episode from "../models/Episode.js";

const calculateDeviation = (predicted, actual) => {
  if (predicted <= 0) {
    throw new Error("Predicted cost must be greater than zero");
  }

  const variance = actual - predicted;
  const deviation = (variance / predicted) * 100;

  let status = "Within Budget";

  if (deviation > 10) status = "Over Budget";
  if (deviation < -10) status = "Under Budget";

  return {
    variance: Number(variance.toFixed(2)),
    deviation_percentage: Number(deviation.toFixed(2)),
    status
  };
};

// CREATE
export const createEpisode = async (req, res, next) => {
  try {
    const { episode, predicted_cost, actual_cost } = req.body;

    if (!episode || !Number.isFinite(predicted_cost) ||
        predicted_cost <= 0 || !Number.isFinite(actual_cost) ||
        actual_cost < 0) {
      return res.status(400).json({
        message: "Valid episode, predicted_cost and actual_cost are required"
      });
    }

    const result = calculateDeviation(predicted_cost, actual_cost);

    const savedEpisode = await Episode.create({
      ...episode,
      predicted_cost,
      actual_cost,
      ...result
    });

    res.status(201).json({
      message: "Episode created successfully",
      episode: savedEpisode
    });
  } catch (error) {
    next(error);
  }
};

// READ ALL
export const getEpisodes = async (req, res, next) => {
  try {
    const episodes = await Episode.find().sort({ createdAt: -1 });
    res.json(episodes);
  } catch (error) {
    next(error);
  }
};

// READ ONE
export const getEpisodeById = async (req, res, next) => {
  try {
    const episode = await Episode.findById(req.params.id);

    if (!episode) {
      return res.status(404).json({ message: "Episode not found" });
    }

    res.json(episode);
  } catch (error) {
    next(error);
  }
};

// UPDATE ACTUAL COST
export const updateEpisode = async (req, res, next) => {
  try {
    const { actual_cost } = req.body;

    if (!Number.isFinite(actual_cost) || actual_cost < 0) {
      return res.status(400).json({
        message: "A valid non-negative actual_cost is required"
      });
    }

    const episode = await Episode.findById(req.params.id);

    if (!episode) {
      return res.status(404).json({ message: "Episode not found" });
    }

    const result = calculateDeviation(
      episode.predicted_cost,
      actual_cost
    );

    episode.actual_cost = actual_cost;
    episode.variance = result.variance;
    episode.deviation_percentage = result.deviation_percentage;
    episode.status = result.status;

    await episode.save();

    res.json({
      message: "Episode updated successfully",
      episode
    });
  } catch (error) {
    next(error);
  }
};

// DELETE
export const deleteEpisode = async (req, res, next) => {
  try {
    const episode = await Episode.findByIdAndDelete(req.params.id);

    if (!episode) {
      return res.status(404).json({ message: "Episode not found" });
    }

    res.json({ message: "Episode deleted successfully" });
  } catch (error) {
    next(error);
  }
};

// ANALYTICS
export const getAnalytics = async (req, res, next) => {
  try {
    const result = await Episode.aggregate([
      {
        $group: {
          _id: null,
          total_episodes: { $sum: 1 },
          average_predicted_cost: { $avg: "$predicted_cost" },
          average_actual_cost: { $avg: "$actual_cost" },
          over_budget_count: {
            $sum: {
              $cond: [{ $eq: ["$status", "Over Budget"] }, 1, 0]
            }
          }
        }
      }
    ]);

    const analytics = result[0] || {
      total_episodes: 0,
      average_predicted_cost: 0,
      average_actual_cost: 0,
      over_budget_count: 0
    };

    delete analytics._id;

    res.json(analytics);
  } catch (error) {
    next(error);
  }
};
