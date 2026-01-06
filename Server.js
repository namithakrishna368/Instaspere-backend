import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import ConnectDB from "./Config/db.js";
import Userroute from "./Routes/Userroute.js";
import path from "path";

dotenv.config();

const app = express();

app.use(cors());
app.use(express.json());


app.use("/uploads", express.static(path.join(process.cwd(), "uploads")));


ConnectDB();

app.use("/", Userroute);

app.listen(3000, () => {
  console.log("Server started on port 3000");
});
