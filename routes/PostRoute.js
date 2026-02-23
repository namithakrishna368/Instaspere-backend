import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import { upload } from "../middleware/Multer.js";
import {
    getAllPosts, getUserPosts, createPost, toggleLikePost,
    addComment, deletePost, deleteComment, replyToComment,
    deleteReply, toggleLikeComment, getPostLikes, getCommentLikes
} from "../Controllers/postController.js";

const router = express.Router();

router.get("/", protect, getAllPosts);
router.get("/user/:userId", protect, getUserPosts);
router.get("/likes/:postId", protect, getPostLikes);
router.get("/likes/:postId/:commentId", protect, getCommentLikes);

router.post("/create", protect, upload.array("images", 5), createPost);
router.post("/comment/:postId", protect, addComment);
router.post("/comment/:postId/:commentId/reply", protect, replyToComment);

router.put("/like/:postId", protect, toggleLikePost);
router.put("/comment/:postId/:commentId/like", protect, toggleLikeComment);

router.delete("/:postId", protect, deletePost);
router.delete("/comment/:postId/:commentId", protect, deleteComment);
router.delete("/comment/:postId/:commentId/reply/:replyId", protect, deleteReply);

export default router;
