import express from "express";
import {
  registerUser,
  loginUser,
  getProfile,
  editProfile,
  protect,
} from "../Controllers/userController.js";

import { upload } from "../Multer.js";

const Userroute = express.Router();

Userroute.post("/register", registerUser);
Userroute.post("/login", loginUser);

Userroute.get("/profile", protect, getProfile);

Userroute.put(
  "/profile/edit",
  protect,
  upload.single("profilePic"),
  editProfile
);

export default Userroute;
