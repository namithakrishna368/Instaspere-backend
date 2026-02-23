import Message from "../Models/Message.js";
import User from "../Models/User.js";
import { emitToUser } from "../utils/socketEmit.js";
import cloudinary from "../Config/cloudinary.js";

/* =========================
   SEND MESSAGE
========================= */
export const sendMessage = async (req, res) => {
    try {
        const { recipientId, text } = req.body;
        const senderId = req.user.id;

        let imageUrl = null;
        if (req.file) {
            const result = await cloudinary.uploader.upload(req.file.path, {
                folder: "vanish/messages",
            });
            imageUrl = result.secure_url;
        }

        if (!recipientId || (!text && !imageUrl)) {
            return res.status(400).json({ message: "Recipient and content required" });
        }

        const message = await Message.create({
            sender: senderId,
            recipient: recipientId,
            text: text || "",
            image: imageUrl,
        });

        const populatedMessage = await Message.findById(message._id)
            .populate("sender", "username avatar")
            .populate("recipient", "username avatar");

        // Real-time emit to recipient
        emitToUser(recipientId, "receive_message", populatedMessage);

        res.status(201).json(populatedMessage);
    } catch (error) {
        res.status(500).json({ message: "Failed to send message" });
    }
};

/* =========================
   GET MESSAGES (Chat History)
========================= */
export const getMessages = async (req, res) => {
    try {
        const { userId } = req.params;
        const myId = req.user.id;

        const messages = await Message.find({
            $or: [
                { sender: myId, recipient: userId },
                { sender: userId, recipient: myId },
            ],
        })
            .sort({ createdAt: 1 }) // Oldest first
            .populate("sender", "username avatar")
            .populate("recipient", "username avatar");

        // Mark incoming messages as read
        await Message.updateMany(
            { sender: userId, recipient: myId, isRead: false },
            { $set: { isRead: true } }
        );

        // Notify myself to update unread count
        emitToUser(myId, "messages_read", { readCount: messages.length }); // Data is dummy, trigger is key

        res.json(messages);
    } catch (error) {
        res.status(500).json({ message: "Failed to fetch messages" });
    }
};

/* =========================
   GET CONVERSATIONS (Inbox)
========================= */
/* =========================
   GET CONVERSATIONS (Inbox)
========================= */
export const getConversations = async (req, res) => {
    try {
        const userId = req.user.id;

        // Fetch current user's following list to determine "Requests"
        const currentUser = await User.findById(userId).select("following");

        // Find all unique users interacted with
        const messages = await Message.find({
            $or: [{ sender: userId }, { recipient: userId }],
        })
            .sort({ createdAt: -1 })
            .populate("sender", "username avatar")
            .populate("recipient", "username avatar");

        const conversations = new Map();

        // Filter out messages where sender or recipient is null (deleted users)
        const validMessages = messages.filter(msg => msg.sender && msg.recipient);

        validMessages.forEach((msg) => {
            const otherUser =
                msg.sender._id.toString() === userId ? msg.recipient : msg.sender;
            const otherUserId = otherUser._id.toString();

            if (!conversations.has(otherUserId)) {

                const hasReplied = validMessages.some(
                    m => m.sender._id.toString() === userId && m.recipient._id.toString() === otherUserId
                );

                const isFollowing = currentUser.following.some(id => id.toString() === otherUserId);

                // If I am sender, it's not a request (I initiated or replied)
                // If I am recipient, and not following, and haven't replied -> Request
                const isRequest = !isFollowing && !hasReplied && msg.sender._id.toString() !== userId;

                conversations.set(otherUserId, {
                    user: otherUser,
                    lastMessage: msg.image ? "🖼️ Image" : msg.text,
                    createdAt: msg.createdAt,
                    // Read if I sent it OR if I have read it
                    isRead: msg.sender._id.toString() === userId || msg.isRead,
                    isRequest: isRequest
                });
            }
        });

        res.json(Array.from(conversations.values()));
    } catch (error) {
        console.error("Get conversations error:", error);
        res.status(500).json({ message: "Failed to load conversations" });
    }
};

/* =========================
   GET UNREAD COUNT
========================= */
export const getUnreadCount = async (req, res) => {
    try {
        const userId = req.user.id;
        // Count total unread messages for this user
        // We could distinct by sender to get "unread conversations" but unread messages count is usually fine too.
        // Let's do unique conversations count to mimic Instagram "red dot with number" better.
        // But simply "number of new messages" is also standard.
        // Let's stick to total unread messages for performance/simplicity, or distinct senders for "chat count".
        // Distinct senders is better user experience.
        const unreadSenders = await Message.distinct("sender", {
            recipient: userId,
            isRead: false
        });

        res.json({ count: unreadSenders.length });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Failed to get unread count" });
    }
};
