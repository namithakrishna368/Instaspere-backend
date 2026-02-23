import dotenv from "dotenv";
dotenv.config();

import express from "express";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";
import { Server } from "socket.io";
import http from "http";

import ConnectDB from "./Config/db.js";
import UserRoutes from "./routes/userRoute.js";
import PostRoutes from "./routes/PostRoute.js";
import MessageRoutes from "./routes/MessageRoute.js";
import NotificationRoutes from "./routes/NotificationRoute.js";
import { initSocket } from "./utils/socketEmit.js";
import passport from "passport";
import configurePassport from "./Config/passport.js";

ConnectDB();

const app = express();
const server = http.createServer(app);

/* ES MODULE FIX */
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/* MIDDLEWARES */
const allowedOrigins = [
  "http://localhost:5173",
  "http://localhost:5174",
  process.env.CLIENT_URL,
].filter(Boolean);

app.use(cors({
  origin: allowedOrigins,
  credentials: true,
}));

app.use((req, res, next) => {
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin-allow-popups");
  next();
});

app.use(express.json());
app.use(passport.initialize());
configurePassport();

/* STATIC */
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

/* ROUTES */
app.use("/api/users", UserRoutes);
app.use("/api/posts", PostRoutes);
app.use("/api/messages", MessageRoutes);
app.use("/api/notifications", NotificationRoutes);

app.get("/", (req, res) => {
  res.send("Vanish API running 🚀");
});

/* SOCKET IO */
const io = new Server(server, {
  cors: {
    origin: allowedOrigins,
    credentials: true,
  },
});

initSocket(io);

/* START SERVER */
const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
});
