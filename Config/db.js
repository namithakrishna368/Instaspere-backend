import mongoose from "mongoose";

export default async function ConnectDB() {
    try {
        await mongoose.connect(process.env.MongoDB_Url)
        console.log("mongo Atles DB connected");
        
    } catch (error) {
        console.log("something went wrong at connection",error);
        
    }
}