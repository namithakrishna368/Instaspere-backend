import { OAuth2Client } from "google-auth-library";
import jwt from "jsonwebtoken";
import { userModel } from "../Models/user.js";


const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);


export const googleAuth = async (req, res) => {
const { token } = req.body;


const ticket = await client.verifyIdToken({
idToken: token,
audience: process.env.GOOGLE_CLIENT_ID,
});


const { email, sub, picture } = ticket.getPayload();


let user = await userModel.findOne({ email });


if (!user) {
user = await userModel.create({
username: email.split("@")[0],
email,
googleId: sub,
profilePic: picture,
});
}


const appToken = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: "7d" });
res.json({ token: appToken, user });
};