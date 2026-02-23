import mongoose from "mongoose";
import dotenv from "dotenv";
import User from "./Models/User.js";

dotenv.config();

const check = async () => {
    try {
        console.log("Connecting to:", process.env.MONGO_URI);
        await mongoose.connect(process.env.MONGO_URI);
        const users = await User.find({}, "email username");
        console.log("Users in DB:", users);
    } catch (e) {
        console.log("Error:", e);
    } finally {
        mongoose.disconnect();
    }
};
check();
