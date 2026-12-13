import express from "express";
import {
  createEpisode,
  getEpisodes,
  getEpisodeById,
  updateEpisode,
  deleteEpisode,
  getAnalytics
} from "../controllers/episodeController.js";
import { protect, authorize } from "../middleware/authMiddleware.js";

const router = express.Router();

router.use(protect);

router.get("/", authorize("Admin", "Analyst", "Viewer"), getEpisodes);
router.get("/analytics", authorize("Admin", "Analyst", "Viewer"), getAnalytics);
router.get("/:id", authorize("Admin", "Analyst", "Viewer"), getEpisodeById);

router.post("/", authorize("Admin", "Analyst"), createEpisode);
router.patch("/:id", authorize("Admin", "Analyst"), updateEpisode);
router.delete("/:id", authorize("Admin"), deleteEpisode);

export default router;
