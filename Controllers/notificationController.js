import Notification from "../Models/Notification.js";
import User from "../Models/User.js";

/* =========================
   GET NOTIFICATIONS
========================= */
export const getNotifications = async (req, res) => {
    try {
        const userId = req.user.id;
        console.log("[NOTIF] Fetching notifications for userId:", userId);

        // Fetch current user's following list
        const user = await User.findById(userId).select("following");
        const followingList = (user?.following || []).map(id => id.toString());
        console.log("[NOTIF] Current user's following list IDs:", followingList);

        const notifications = await Notification.find({ recipient: userId })
            .populate("sender", "username avatar isPrivate followRequests")
            .populate("post", "images")
            .sort({ createdAt: -1 })
            .lean();

        const formattedNotifications = notifications
            .filter(notif => notif.sender && notif.sender._id)
            .map(notif => {
                const senderId = notif.sender._id.toString();

                // Am I following this sender?
                const isFollowing = followingList.includes(senderId);

                // Have I sent a follow request to this sender?
                // sender.followRequests = list of people who requested to follow the SENDER
                // So: if currentUser is in sender's followRequests → I have a pending request to them
                const senderFollowRequests = (notif.sender.followRequests || []).map(id => id.toString());
                const isRequested = senderFollowRequests.includes(userId);

                console.log(`[NOTIF] sender: ${notif.sender.username} | type: ${notif.type} | isPrivate: ${notif.sender.isPrivate} | isFollowing: ${isFollowing} | isRequested: ${isRequested}`);

                return {
                    ...notif,
                    sender: {
                        _id: notif.sender._id,
                        username: notif.sender.username,
                        avatar: notif.sender.avatar,
                        isPrivate: notif.sender.isPrivate,
                        isFollowing,
                        isRequested,
                    }
                };
            });

        res.json(formattedNotifications);
    } catch (error) {
        console.error("GET NOTIFICATIONS ERROR:", error);
        res.status(500).json({ message: "Failed to fetch notifications" });
    }
};

/* =========================
   MARK AS READ
========================= */
export const markNotificationsRead = async (req, res) => {
    try {
        await Notification.updateMany(
            { recipient: req.user.id, isRead: false },
            { $set: { isRead: true } }
        );
        res.json({ message: "Notifications marked as read" });
    } catch (error) {
        res.status(500).json({ message: "Failed to mark notifications" });
    }
};

/* =========================
   GET NOTIFICATION COUNTS
========================= */
export const getNotificationCounts = async (req, res) => {
    try {
        const userId = req.user.id;

        const unreadCount = await Notification.countDocuments({
            recipient: userId,
            isRead: false
        });

        const requestCount = await Notification.countDocuments({
            recipient: userId,
            type: "follow_request"
        });

        res.json({ unreadCount, requestCount });
    } catch (error) {
        res.status(500).json({ message: "Failed to fetch counts" });
    }
};

/* =========================
   DELETE NOTIFICATION
========================= */
export const deleteNotification = async (req, res) => {
    try {
        const { id } = req.params;
        await Notification.findByIdAndDelete(id);
        res.json({ message: "Notification deleted" });
    } catch (error) {
        res.status(500).json({ message: "Failed to delete notification" });
    }
};
