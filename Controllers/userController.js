import User from "../Models/User.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import Notification from "../Models/Notification.js";
import { emitToUser } from "../utils/socketEmit.js";
import mongoose from "mongoose";
import cloudinary from "../Config/cloudinary.js";

/* =========================
   🔐 GENERATE JWT
========================= */
const generateToken = (id) => {
    return jwt.sign({ id }, process.env.JWT_SECRET, {
        expiresIn: "7d",
    });
};

/* =========================
   ✅ REGISTER USER
========================= */
export const registerUser = async (req, res) => {
    try {
        const { username, email, password, name } = req.body;

        if (!username || !email || !password) {
            return res.status(400).json({
                message: "Please provide username, email and password",
            });
        }

        const emailLower = email.toLowerCase();
        if (!emailLower.endsWith("@gmail.com")) {
            return res.status(400).json({
                message: "Only @gmail.com emails are allowed for registration",
            });
        }

        const existingUser = await User.findOne({
            $or: [{ email: emailLower }, { username }],
        });

        if (existingUser) {
            const field = existingUser.email === emailLower ? "Email" : "Username";
            return res.status(400).json({
                message: `${field} already exists`,
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const user = await User.create({
            username,
            name: name || "",
            email: emailLower,
            password: hashedPassword,
        });

        res.status(201).json({
            _id: user._id,
            username: user.username,
            email: user.email,
            token: generateToken(user._id),
        });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

/* =========================
   ✅ LOGIN USER
========================= */
export const loginUser = async (req, res) => {
    try {
        const { email, password } = req.body;

        console.log("Login attempt:", email);

        if (!email || !password) {
            return res.status(400).json({
                message: "Email and password required",
            });
        }

        // Ensure email matches the lowercase format used in registration
        const user = await User.findOne({ email: email.toLowerCase() }).select("+password");

        if (!user) {
            console.log("Login failed: User not found");
            return res.status(401).json({
                message: "Invalid email or password",
            });
        }

        const isMatch = await bcrypt.compare(password, user.password);

        if (!isMatch) {
            console.log("Login failed: Password mismatch");
            return res.status(401).json({
                message: "Invalid email or password",
            });
        }

        const token = generateToken(user._id);

        res.status(200).json({
            token,
            user: {
                _id: user._id,
                username: user.username,
                email: user.email,
            },
        });
    } catch (error) {
        console.error("Login Error:", error);
        res.status(500).json({ message: "Server error" });
    }
};

/* =========================
   ✅ GOOGLE LOGIN USER (Passport.js)
========================= */
export const googleLogin = async (req, res) => {
    try {
        // Passport middleware already authenticated and found/created the user
        const user = req.user;

        if (!user) {
            return res.status(401).json({ message: "Google authentication failed" });
        }

        const jwtToken = generateToken(user._id);

        res.status(200).json({
            token: jwtToken,
            user: {
                _id: user._id,
                username: user.username,
                email: user.email,
                avatar: user.avatar,
            },
        });
    } catch (error) {
        console.error("Google Login Error:", error);
        res.status(500).json({ message: "Google Login failed" });
    }
};

/* =========================
   👤 GET MY PROFILE (FINAL – ONLY ONE)
========================= */
export const getMyProfile = async (req, res) => {
    res.status(200).json(req.user);
};

/* =========================
   👀 GET USER PROFILE BY USERNAME
========================= */
export const getUserProfile = async (req, res) => {
    try {
        const { username } = req.params;

        // Case-insensitive lookup
        const user = await User.findOne({
            username: { $regex: new RegExp(`^${username}$`, "i") }
        })
            .select("-password")
            .populate("followers following followRequests", "_id");

        if (!user) {
            console.log(`Profile lookup failed for username: ${username}`); // Log for debug
            return res.status(404).json({ message: "User not found" });
        }

        const viewerId = req.user?.id;

        const isOwner =
            viewerId && user._id.toString() === viewerId;

        const isFollowing =
            viewerId &&
            user.followers.some(
                (f) => f._id.toString() === viewerId
            );

        const isRequested =
            viewerId &&
            user.followRequests.some(
                (r) => r._id.toString() === viewerId
            );

        // 🔒 PRIVATE + NOT FOLLOWING
        if (user.isPrivate && !isOwner && !isFollowing) {
            return res.json({
                _id: user._id,
                username: user.username,
                avatar: user.avatar,
                bio: user.bio,
                isPrivate: true,
                isFollowing: false,
                isRequested,
                followersCount: user.followersCount || user.followers.length,
                followingCount: user.followingCount || user.following.length,
            });
        }

        res.json({
            ...user.toObject(),
            isPrivate: user.isPrivate,
            isFollowing,
            isRequested,
            followersCount: user.followersCount || user.followers.length,
            followingCount: user.followingCount || user.following.length,
        });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};


/* =========================
   🔒 TOGGLE PRIVATE ACCOUNT
========================= */
export const togglePrivateAccount = async (req, res) => {
    try {
        const user = await User.findById(req.user.id);

        user.isPrivate = !user.isPrivate;
        await user.save();

        res.json({
            message: `Account is now ${user.isPrivate ? "Private" : "Public"}`,
            isPrivate: user.isPrivate,
        });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

/* =========================
   ✏️ UPDATE PROFILE
========================= */
export const editProfile = async (req, res) => {
    try {
        const { username, bio, password, avatar, isPrivate, name } = req.body;

        const user = await User.findById(req.user.id);

        if (username) user.username = username;
        if (name) user.name = name;
        if (bio !== undefined) user.bio = bio;
        if (avatar) user.avatar = avatar;
        if (isPrivate !== undefined) user.isPrivate = isPrivate;
        if (req.file) {
            const result = await cloudinary.uploader.upload(req.file.path, {
                folder: "vanish/avatars",
            });
            user.avatar = result.secure_url;
        }

        if (password && password.trim()) {
            user.password = await bcrypt.hash(password, 10);
        }

        await user.save();

        res.json({ message: "Profile updated successfully", user });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

/* =========================
   🔁 FOLLOW / UNFOLLOW (FIXED)
========================= */
/* =========================
   🔁 FOLLOW / UNFOLLOW (FIXED ATOMIC)
========================= */
export const toggleFollow = async (req, res) => {
    try {
        if (req.user.id === req.params.userId) {
            return res.status(400).json({ message: "You cannot follow yourself" });
        }

        const targetUserId = req.params.userId;
        const currentUserId = req.user.id; // String

        const targetUser = await User.findById(targetUserId);
        const currentUser = await User.findById(currentUserId);

        if (!targetUser || !currentUser) {
            return res.status(404).json({ message: "User not found" });
        }

        // Check relationship efficiently
        const isFollowing = targetUser.followers.some(id => id.toString() === currentUserId);
        const isRequested = targetUser.followRequests.some(id => id.toString() === currentUserId);

        if (isFollowing) {
            // UNFOLLOW ATOMICALLY
            await User.updateOne({ _id: targetUserId }, {
                $pull: { followers: currentUserId },
                $inc: { followersCount: -1 }
            });
            await User.updateOne({ _id: currentUserId }, {
                $pull: { following: targetUserId },
                $inc: { followingCount: -1 }
            });

            return res.json({ status: "unfollowed" });
        } else if (isRequested) {
            // CANCEL FOLLOW REQUEST
            await User.updateOne({ _id: targetUserId }, {
                $pull: { followRequests: currentUserId }
            });

            // Also delete the pending follow_request notification
            await Notification.deleteMany({
                recipient: targetUserId,
                sender: currentUserId,
                type: "follow_request"
            });

            return res.json({ status: "unrequested" });
        } else {
            // FOLLOW or REQUEST
            if (targetUser.isPrivate) {
                // Check if already requested
                if (!targetUser.followRequests.includes(currentUserId)) {
                    await User.updateOne({ _id: targetUserId }, { $addToSet: { followRequests: currentUserId } });

                    // Notification
                    const notification = await Notification.create({
                        recipient: targetUserId,
                        sender: currentUserId,
                        type: "follow_request",
                    });

                    emitToUser(targetUserId, "notification", {
                        ...notification.toObject(),
                        sender: {
                            _id: currentUserId,
                            username: currentUser.username,
                            avatar: currentUser.avatar,
                        },
                    });

                    emitToUser(targetUserId, "follow:request", {
                        _id: currentUserId,
                        username: currentUser.username,
                        avatar: currentUser.avatar,
                    });
                }
                return res.json({ status: "requested" });
            } else {
                // PUBLIC FOLLOW ATOMICALLY
                await User.updateOne({ _id: targetUserId }, {
                    $addToSet: { followers: currentUserId },
                    $pull: { followRequests: currentUserId }, // Clean up if any
                    $inc: { followersCount: 1 }
                });
                await User.updateOne({ _id: currentUserId }, {
                    $addToSet: { following: targetUserId },
                    $inc: { followingCount: 1 }
                });

                // Notification
                const notification = await Notification.create({
                    recipient: targetUserId,
                    sender: currentUserId,
                    type: "follow",
                });

                emitToUser(targetUserId, "notification", {
                    ...notification.toObject(),
                    sender: {
                        _id: currentUserId,
                        username: currentUser.username,
                        avatar: currentUser.avatar,
                    },
                });

                return res.json({ status: "followed" });
            }
        }
    } catch (error) {
        console.error("FOLLOW ERROR:", error);
        res.status(500).json({ message: "Follow failed" });
    }
};

/* ======================
   GET FOLLOW REQUESTS (FIXED)
====================== */
export const getFollowRequests = async (req, res) => {
    try {
        const user = await User.findById(req.user.id).populate(
            "followRequests",
            "username avatar"
        );

        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }

        res.status(200).json(user.followRequests);
    } catch (error) {
        res.status(500).json({ message: "Failed to load follow requests" });
    }
};

/* ======================
   ACCEPT / REJECT REQUEST (FIXED)
====================== */
/* ======================
   ACCEPT / REJECT REQUEST (FIXED)
====================== */
export const respondFollowRequest = async (req, res) => {
    try {
        const { requesterId, action, notificationId } = req.body;

        console.log(`Responding to follow request: Action=${action}, Requester=${requesterId}, User=${req.user.id}`);

        if (!["accept", "reject"].includes(action)) {
            return res.status(400).json({ message: "Invalid action" });
        }

        const userId = req.user.id;
        const user = await User.findById(userId);

        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }

        // Atomic approach to avoid race conditions
        // 1. Remove from requests (in both cases)
        const pullResult = await User.updateOne(
            { _id: userId, followRequests: requesterId },
            { $pull: { followRequests: requesterId } }
        );

        if (pullResult.modifiedCount === 0) {
            // Ensure notification is cleaned up even if request was already processed
            await Notification.deleteMany({
                recipient: userId,
                sender: requesterId,
                type: "follow_request"
            });

            // Maybe already processed or not in list
            // Check if already following to give accurate status
            const isFollower = user.followers.some(id => id.toString() === requesterId);
            if (isFollower) return res.status(200).json({ status: "already_following" });
            return res.status(200).json({ status: "expired" });
        }

        if (action === "accept") {
            // 2. Add to followers (User) and following (Requester) atomically + Increment Counts
            await User.updateOne({ _id: userId }, {
                $addToSet: { followers: requesterId },
                $inc: { followersCount: 1 }
            });

            await User.updateOne({ _id: requesterId }, {
                $addToSet: { following: userId },
                $inc: { followingCount: 1 }
            });

            // Notify Requester that their request was accepted
            const notification = await Notification.create({
                recipient: requesterId,
                sender: userId,
                type: "follow_accept",
            });

            emitToUser(requesterId, "notification", {
                ...notification.toObject(),
                sender: {
                    _id: user._id,
                    username: user.username,
                    avatar: user.avatar,
                },
            });

            // ✅ Instagram style: convert follow_request → follow so acceptor sees "X started following you"
            await Notification.findOneAndUpdate(
                { recipient: userId, sender: requesterId, type: "follow_request" },
                { type: "follow", isRead: false, createdAt: new Date() }
            );

            // Emit real-time update to acceptor so their badge + notifications page refresh
            emitToUser(userId, "notification:update", { action: "request_accepted", requesterId });
        } else {
            // REJECT: Delete the follow_request notification from DB
            await Notification.deleteMany({
                recipient: userId,
                sender: requesterId,
                type: "follow_request"
            });
        }

        // Emit to the current user so their Notifications page updates in real-time
        emitToUser(userId, "follow:responded", {
            notificationId,
            requesterId,
            action,
        });

        res.json({ status: action });
    } catch (error) {
        console.error("RESPOND FOLLOW REQUEST ERROR:", error);
        res.status(500).json({ message: "Failed to respond to follow request" });
    }
};

/* ======================
   USER SUGGESTIONS
====================== */
export const getUserSuggestions = async (req, res) => {
    try {
        const currentUser = await User.findById(req.user.id);

        if (!currentUser) {
            return res.status(404).json({ message: "User not found" });
        }

        const suggestions = await User.find({
            _id: {
                $ne: currentUser._id,
                $nin: currentUser.following,
            },
        }).select("username avatar");

        res.status(200).json(suggestions);
    } catch (error) {
        console.error("Suggestions error:", error);
        res.status(500).json({ message: "Failed to load suggestions" });
    }
};

/* ======================
   SEARCH USERS
====================== */
export const searchUsers = async (req, res) => {
    try {
        const { query } = req.query;
        if (!query) return res.json([]);

        const users = await User.find({
            $and: [
                { _id: { $ne: req.user.id } },
                {
                    $or: [
                        { username: { $regex: query, $options: "i" } },
                        { name: { $regex: query, $options: "i" } }
                    ]
                }
            ]
        })
            .select("username name avatar email isPrivate followers followRequests")
            .limit(20);

        const results = users.map(user => {
            const isFollowing = user.followers.some(id => id.toString() === req.user.id);
            const isRequested = user.followRequests.some(id => id.toString() === req.user.id);

            return {
                _id: user._id,
                username: user.username,
                name: user.name,
                avatar: user.avatar,
                isPrivate: user.isPrivate,
                isFollowing,
                isRequested
            };
        });

        res.json(results);
    } catch (error) {
        console.error("Search error:", error);
        res.status(500).json({ message: "Search failed" });
    }
};

/* ======================
   🔖 TOGGLE SAVE POST
====================== */
export const toggleSavePost = async (req, res) => {
    try {
        const user = await User.findById(req.user.id);
        const { postId } = req.params;

        const alreadySaved = user.savedPosts.includes(postId);

        if (alreadySaved) {
            user.savedPosts = user.savedPosts.filter((id) => id.toString() !== postId);
        } else {
            user.savedPosts.push(postId);
        }

        await user.save();

        res.json({
            saved: !alreadySaved,
            savedPosts: user.savedPosts
        });
    } catch (error) {
        res.status(500).json({ message: "Toggle save failed" });
    }
};

/* ======================
   🔖 GET SAVED POSTS
====================== */
export const getSavedPosts = async (req, res) => {
    try {
        const user = await User.findById(req.user.id).populate({
            path: "savedPosts",
            options: { sort: { createdAt: -1 } }, // Newest first
        });

        res.json(user.savedPosts);
    } catch (error) {
        res.status(500).json({ message: "Failed to fetch saved posts" });
    }
};

/* ======================
   🛠️ SYNC COUNTS (MIGRATION)
====================== */
export const syncCounts = async (req, res) => {
    try {
        const users = await User.find({});

        let updated = 0;
        for (const user of users) {
            const fCount = user.followers.length;
            const followingCount = user.following.length;

            // Only update if mismatch (or if 0 and array has items)
            if (user.followersCount !== fCount || user.followingCount !== followingCount) {
                user.followersCount = fCount;
                user.followingCount = followingCount;
                await user.save();
                updated++;
            }
        }

        res.json({ message: "Counts synced successfully", updatedUsers: updated, totalUsers: users.length });
    } catch (error) {
        console.error("Sync error:", error);
        res.status(500).json({ message: "Sync failed" });
    }
};

/* =========================
   GET FOLLOWERS LIST
========================= */
export const getFollowers = async (req, res) => {
    try {
        const user = await User.findById(req.params.userId)
            .populate("followers", "username avatar name")
            .select("followers isPrivate");

        if (!user) return res.status(404).json({ message: "User not found" });

        const viewerId = req.user?.id;
        const isOwner = viewerId && user._id.toString() === viewerId;

        // Private account check: only owner or followers can see the list
        if (user.isPrivate && !isOwner) {
            const viewer = await User.findById(viewerId).select("following");
            const isFollowing = viewer?.following?.some(id => id.toString() === user._id.toString());
            if (!isFollowing) {
                return res.status(403).json({ message: "This account is private" });
            }
        }

        // Add isFollowing status for each follower relative to the viewer
        const viewerDoc = await User.findById(viewerId).select("following");
        const viewerFollowing = viewerDoc?.following?.map(id => id.toString()) || [];

        const followers = user.followers.map(f => ({
            _id: f._id,
            username: f.username,
            avatar: f.avatar,
            name: f.name,
            isFollowing: viewerFollowing.includes(f._id.toString()),
        }));

        res.json(followers);
    } catch (error) {
        console.error("Get followers error:", error);
        res.status(500).json({ message: error.message });
    }
};

/* =========================
   GET FOLLOWING LIST
========================= */
export const getFollowing = async (req, res) => {
    try {
        const user = await User.findById(req.params.userId)
            .populate("following", "username avatar name")
            .select("following isPrivate");

        if (!user) return res.status(404).json({ message: "User not found" });

        const viewerId = req.user?.id;
        const isOwner = viewerId && user._id.toString() === viewerId;

        // Private account check
        if (user.isPrivate && !isOwner) {
            const viewer = await User.findById(viewerId).select("following");
            const isFollowing = viewer?.following?.some(id => id.toString() === user._id.toString());
            if (!isFollowing) {
                return res.status(403).json({ message: "This account is private" });
            }
        }

        // Add isFollowing status for each user relative to the viewer
        const viewerDoc = await User.findById(viewerId).select("following");
        const viewerFollowing = viewerDoc?.following?.map(id => id.toString()) || [];

        const following = user.following.map(f => ({
            _id: f._id,
            username: f.username,
            avatar: f.avatar,
            name: f.name,
            isFollowing: viewerFollowing.includes(f._id.toString()),
        }));

        res.json(following);
    } catch (error) {
        console.error("Get following error:", error);
        res.status(500).json({ message: error.message });
    }
};