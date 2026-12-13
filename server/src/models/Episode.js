
import mongoose from "mongoose";

const episodeSchema = new mongoose.Schema(
  {
    age_band: {
      type: String,
      required: true,
      enum: ["18-30", "31-45", "46-60", "60+"]
    },

    treatment_category: {
      type: String,
      required: true,
      enum: ["Oncology", "Cardiology", "Orthopedics", "General Surgery"]
    },

    complexity: {
      type: String,
      required: true,
      enum: ["Low", "Medium", "High"]
    },

    region: {
      type: String,
      required: true,
      enum: ["Central", "North", "South", "West"]
    },

    planned_stay_days: {
      type: Number,
      required: true,
      min: 1,
      max: 30
    },

    planned_procedures: {
      type: Number,
      required: true,
      min: 0,
      max: 20
    },

    planned_investigations: {
      type: Number,
      required: true,
      min: 1,
      max: 30
    },

    insurance_category: {
      type: String,
      required: true,
      enum: ["Private", "Public", "Self-Pay"]
    },

    predicted_cost: {
      type: Number,
      required: true,
      min: 0
    },

    actual_cost: {
      type: Number,
      required: true,
      min: 0
    },

    variance: Number,
    deviation_percentage: Number,

    status: {
      type: String,
      enum: ["Over Budget", "Under Budget", "Within Budget"],
      required: true
    }
  },
  { timestamps: true }
);

export default mongoose.model("Episode", episodeSchema);
