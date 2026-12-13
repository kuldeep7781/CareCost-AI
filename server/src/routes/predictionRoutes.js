import express from "express";
import { createPrediction } from "../controllers/predictionController.js";
import { protect, authorize } from "../middleware/authMiddleware.js";

const router = express.Router();

// Only authenticated Analysts and Admins may request model predictions.
router.post("/", protect, authorize("Admin", "Analyst"), createPrediction);

export default router;
