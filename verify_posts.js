
import axios from "axios";

const API_URL = "http://localhost:5000/api";

async function verify() {
    try {
        // 1. Register a temp user to get a token
        const username = `verifier_${Date.now()}`;
        const email = `${username}@test.com`;
        const password = "password123";

        console.log(`Creating temp user: ${username}`);

        try {
            const registerRes = await axios.post(`${API_URL}/users/register`, {
                username,
                email,
                password
            });

            const token = registerRes.data.token;
            console.log("Got token via registration.");

            // 2. Fetch posts
            const postsRes = await axios.get(`${API_URL}/posts`, {
                headers: { authorization: `Bearer ${token}` }
            });

            const posts = postsRes.data;
            console.log(`Fetched ${posts.length} posts.`);

            const nullUserPosts = posts.filter(p => !p.user);

            if (nullUserPosts.length > 0) {
                console.error("❌ FAILED: Found posts with null user (deleted account):");
                nullUserPosts.forEach(p => console.log(`- Post ID: ${p._id}`));
            } else {
                console.log("✅ SUCCESS: No posts from deleted users found.");
            }

        } catch (regErr) {
            // If registration fails (maybe username collision?), try login if we knew credentials, 
            // but here we just fail.
            // Actually, if registration fails, it might be because we ran this before.
            // Let's try to just use valid data.
            console.error("Registration/Fetch failed:", regErr.response?.data || regErr.message);
        }

    } catch (err) {
        console.error("Script error:", err.message);
    }
}

verify();
