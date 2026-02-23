import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import { upload } from "../middleware/Multer.js";
import { sendMessage, getMessages, getConversations, getUnreadCount } from "../Controllers/messageController.js";

const router = express.Router();

router.post("/", protect, upload.single("image"), sendMessage);
router.get("/conversations", protect, getConversations);
router.get("/unread-count", protect, getUnreadCount);
router.get("/:userId", protect, getMessages);

export default router;
