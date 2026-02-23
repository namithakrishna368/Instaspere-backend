import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import { upload } from "../middleware/Multer.js";
import passport from "passport";
import {
    registerUser, loginUser, googleLogin, getMyProfile, getUserProfile,
    togglePrivateAccount, editProfile, toggleFollow,
    getFollowRequests, respondFollowRequest, getUserSuggestions,
    searchUsers, toggleSavePost, getSavedPosts, syncCounts,
    getFollowers, getFollowing
} from "../Controllers/userController.js";

const router = express.Router();

router.post("/register", registerUser);
router.post("/login", loginUser);
router.post("/google-login",
    passport.authenticate("google-verify-token", { session: false }),
    googleLogin
);
router.post("/sync-counts", syncCounts); // Temporary Migration Route
router.get("/me", protect, getMyProfile);
router.get("/suggestions", protect, getUserSuggestions);
router.get("/search", protect, searchUsers);
router.get("/saved-posts", protect, getSavedPosts);
router.get("/follow-requests", protect, getFollowRequests);

router.put("/edit", protect, upload.single("avatar"), editProfile);
router.put("/toggle-private", protect, togglePrivateAccount);
router.put("/follow-respond", protect, respondFollowRequest);
router.put("/follow/:userId", protect, toggleFollow);
router.put("/save/:postId", protect, toggleSavePost);

router.get("/:userId/followers", protect, getFollowers);
router.get("/:userId/following", protect, getFollowing);
router.get("/:username", protect, getUserProfile);

export default router;