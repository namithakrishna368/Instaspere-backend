// This is a simplified socket emitter. 
// In a real app, you'd export 'io' from server.js or use a global.
// For now, we'll use a placeholder that we can integrate with server.js later.

let io;
const userSocketMap = new Map(); // userId -> socketId

export const initSocket = (socketIo) => {
    io = socketIo;
    io.on("connection", (socket) => {
        console.log("User connected:", socket.id);

        socket.on("join", (userId) => {
            if (userId) {
                userSocketMap.set(userId, socket.id);
                console.log(`Mapped user ${userId} to socket ${socket.id}`);
            }
        });

        socket.on("disconnect", () => {
            // Remove user from map on disconnect if needed (or keep until explicit logout)
            // For simplicity, we might iterate to find and delete
            for (const [uid, sid] of userSocketMap.entries()) {
                if (sid === socket.id) {
                    userSocketMap.delete(uid);
                    break;
                }
            }
        });
    });
};

export const emitToUser = (userId, event, data) => {
    if (!io) return;
    const socketId = userSocketMap.get(userId.toString());
    if (socketId) {
        io.to(socketId).emit(event, data);
    }
};
