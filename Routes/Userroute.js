import express from "express";
import {
  registerUser,
  loginUser,
  getProfile,
  editProfile,
  protect,
  googleLogin
} from "../Controllers/userController.js";
import { googleAuth } from "../Controllers/authController.js";

import { upload } from "../Multer.js";

const Userroute = express.Router();

Userroute.post("/register", registerUser);
Userroute.post("/login", loginUser);
Userroute.post("/google-login", googleLogin);
Userroute.post("/auth/google", googleAuth);


Userroute.get("/profile", protect, getProfile);

Userroute.put(
  "/profile/edit",
  protect,
  upload.single("profilePic"),
  editProfile
);

export default Userroute;
