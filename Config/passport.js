import passport from "passport";
import { Strategy as CustomStrategy } from "passport-custom";
import { OAuth2Client } from "google-auth-library";
import User from "../Models/User.js";
import bcrypt from "bcryptjs";

// Initialize Google Client with the ID from env
const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

const configurePassport = () => {
    passport.use("google-verify-token", new CustomStrategy(
        async (req, done) => {
            try {
                // Get token from body (access_token or id_token)
                const token = req.body.access_token || req.body.id_token;

                if (!token) {
                    return done(null, false, { message: "No token provided" }); // 401
                }

                // Verify the token using Google's official library
                const ticket = await client.verifyIdToken({
                    idToken: token,
                    audience: process.env.GOOGLE_CLIENT_ID,
                });

                const payload = ticket.getPayload();
                const { email, name, picture } = payload;

                if (!email) {
                    return done(null, false, { message: "Email not found in token" });
                }

                // Check if user already exists
                let user = await User.findOne({ email: email.toLowerCase() });

                if (!user) {
                    // Create new user
                    const randomPassword = Math.random().toString(36).slice(-8);
                    const hashedPassword = await bcrypt.hash(randomPassword, 10);

                    // Generate unique username
                    let baseUsername = (name || "user").split(" ").join("").toLowerCase();
                    let username = baseUsername;
                    let counter = 1;
                    while (await User.findOne({ username })) {
                        username = `${baseUsername}${counter}`;
                        counter++;
                    }

                    user = await User.create({
                        username,
                        email: email.toLowerCase(),
                        password: hashedPassword,
                        name: name || username,
                        avatar: picture || "",
                    });
                }

                return done(null, user);
            } catch (error) {
                console.error("Passport Google Verify Error:", error);
                return done(error, null);
            }
        }
    ));
};

export default configurePassport;
