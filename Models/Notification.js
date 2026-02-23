import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema(
    {
        recipient: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
        sender: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
        type: {
            type: String,
            enum: [
                "like",            // Someone liked your post
                "comment",         // Someone commented on your post
                "comment_like",    // Someone liked your comment
                "follow",          // Someone followed you (public account)
                "follow_request",  // Someone requested to follow you (private account)
                "follow_accept",   // Your follow request was accepted
                "mention",         // Someone mentioned you
                "message_request", // Message request from non-follower
                "story_like",      // Someone liked your story
            ],
            required: true
        },
        post: { type: mongoose.Schema.Types.ObjectId, ref: "Post" },
        message: { type: mongoose.Schema.Types.ObjectId, ref: "Message" },
        commentText: { type: String },
        isRead: { type: Boolean, default: false, index: true },
    },
    { timestamps: true }
);

// Compound indexes for fast notification queries
notificationSchema.index({ recipient: 1, createdAt: -1 });
notificationSchema.index({ recipient: 1, isRead: 1 });
notificationSchema.index({ recipient: 1, type: 1 });

export default mongoose.model("Notification", notificationSchema);
