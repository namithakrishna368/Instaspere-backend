import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import { getNotifications, markNotificationsRead, getNotificationCounts, deleteNotification } from "../Controllers/notificationController.js";

const router = express.Router();

router.get("/", protect, getNotifications);
router.get("/counts", protect, getNotificationCounts);
router.put("/read", protect, markNotificationsRead);
router.delete("/:id", protect, deleteNotification);

export default router;
