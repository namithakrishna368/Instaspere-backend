import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { userModel } from "../Models/user.js";


export const protect = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ message: "Authorization token missing" });
    }

    const token = authHeader.split(" ")[1];

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const user = await userModel.findById(decoded.id).select("-password");

    if (!user) {
      return res.status(401).json({ message: "User not found" });
    }

    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({ message: "Invalid or expired token" });
  }
};




export const registerUser = async (req, res) => {
  try {
    const { username, email, password } = req.body;

    if (!username || !email || !password) {
      return res.status(400).json({ message: "All fields are required" });
    }

    const emailExists = await userModel.findOne({ email });
    if (emailExists) {
      return res.status(409).json({ message: "Email already exists" });
    }

    const usernameExists = await userModel.findOne({ username });
    if (usernameExists) {
      return res.status(409).json({ message: "Username already exists" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await userModel.create({
      username,
      email,
      password: hashedPassword,
    });

    const token = jwt.sign(
      { id: user._id },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.status(201).json({
      message: "User registered successfully",
      token,
      user,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};




export const loginUser = async (req, res) => {
  try {
    const { email, username, password, googleId } = req.body;

    
    if (googleId) {
      const user = await userModel.findOne({ email });

      if (!user || user.googleId !== googleId) {
        return res.status(401).json({ message: "Google authentication failed" });
      }

      const token = jwt.sign(
        { id: user._id },
        process.env.JWT_SECRET,
        { expiresIn: "7d" }
      );

      return res.status(200).json({ token, user });
    }

 
    const user = await userModel.findOne({
      $or: [{ email }, { username }],
    });

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    if (!user.password) {
      return res.status(400).json({ message: "Login using Google" });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    const token = jwt.sign(
      { id: user._id },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.status(200).json({ token, user });
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};

export const googleLogin = async (req, res) => {
  try {
    const { email, username, googleId } = req.body;

    if (!email || !googleId) {
      return res.status(400).json({ message: "Google data missing" });
    }

    let user = await userModel.findOne({ email });

    if (!user) {
      user = await userModel.create({
        username: username || email.split("@")[0],
        email,
        googleId,
      });
    }

    if (!user.googleId) {
      user.googleId = googleId;
      await user.save();
    }

    const token = jwt.sign(
      { id: user._id },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.status(200).json({ token, user });
  } catch (error) {
    res.status(500).json({ message: "Google login failed" });
  }
};



export const getProfile = async (req, res) => {
  try {
    const user = req.user;

    res.status(200).json({
      username: user.username,
      email: user.email,
      bio: user.bio,
      profilePic: user.profilePic,
      isPrivate: user.isPrivate,
      followersCount: user.followers?.length || 0,
      followingCount: user.following?.length || 0,
      postsCount: user.postsCount || 0,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};


export const editProfile = async (req, res) => {
  try {
    const { username, bio, isPrivate } = req.body;

    if (username) {
      const exists = await userModel.findOne({
        username,
        _id: { $ne: req.user._id },
      });

      if (exists) {
        return res.status(409).json({ message: "Username already taken" });
      }
    }

    const updateData = { username, bio, isPrivate };

    if (req.file) {
      updateData.profilePic = `/uploads/${req.file.filename}`;
    }

    const updatedUser = await userModel
      .findByIdAndUpdate(req.user._id, updateData, { new: true })
      .select("-password");

    res.status(200).json({
      message: "Profile updated successfully",
      user: updatedUser,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};
