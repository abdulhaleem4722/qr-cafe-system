import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import mongoose from "mongoose";
import dns from "dns";
import http from "http";
import jwt from "jsonwebtoken";
import { Server } from "socket.io";
import rateLimit from "express-rate-limit";
import helmet from "helmet";

import menuRoutes from "./routes/menu.js";
import orderRoutes from "./routes/orders.js";
import authRoutes from "./routes/auth.js";
import adminRoutes from "./routes/admin.js";

dns.setServers(["8.8.8.8", "1.1.1.1"]);
dotenv.config();

const app = express();
const allowedOrigins = (process.env.CLIENT_URL || "http://localhost:5173")
  .split(",")
  .map((s) => s.trim());
app.use(helmet());
app.use(cors({ origin: allowedOrigins }));
app.use(express.json());

app.set("trust proxy", 1);

const limiter = (max) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: "Bohat zyada koshishen, thori der baad dobara karen" },
  });

// Login par password andaze lagane se bachao
app.use("/api/auth/login", limiter(20));

// Order spam se bachao (cafe ke sab customers ek hi WiFi IP par ho sakte hain, is liye hadd kuch kushada rakhi hai)
const orderLimiter = limiter(150);
app.use("/api/orders", (req, res, next) =>
  req.method === "POST" ? orderLimiter(req, res, next) : next()
);

// QR scan ki ginti ko jhoote scans se bachao (sirf POST par, menu dekhna (GET) khula rehta hai)
const scanLimiter = limiter(300);
app.use("/api/menu", (req, res, next) =>
  req.method === "POST" ? scanLimiter(req, res, next) : next()
);

const server = http.createServer(app);
const io = new Server(server, { cors: { origin: allowedOrigins } });

// Sirf login kiye hue staff socket se jur sakte hain
io.use((socket, next) => {
  try {
    socket.user = jwt.verify(socket.handshake.auth?.token, process.env.JWT_SECRET);
    next();
  } catch {
    next(new Error("Login zaroori hai"));
  }
});

// Har staff apne cafe ke room mein jata hai
io.on("connection", (socket) => {
  socket.join(`restaurant:${socket.user.restaurantId}`);
});

app.set("io", io);

app.get("/", (req, res) => {
  res.send("QR Cafe server is running ✅");
});

app.use("/api/menu", menuRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/admin", adminRoutes);

// Maujood nahi route
app.use((req, res) => res.status(404).json({ message: "Nahi mila" }));

// Aakhri jaal: andar ka koi error, stack trace ya code bahar nahi jata
app.use((err, req, res, next) => {
  if (err.type === "entity.parse.failed") return res.status(400).json({ message: "Data ghalat hai" });
  if (err.type === "entity.too.large") return res.status(413).json({ message: "Data bohat bara hai" });
  console.error(err);
  res.status(500).json({ message: "Server mein masla aaya, dobara koshish karen" });
});

const PORT = process.env.PORT || 5000;

mongoose
  .connect(process.env.MONGO_URI)
  .then(() => {
    console.log("MongoDB connected ✅");
    server.listen(PORT, () => console.log(`Server running on port ${PORT}`));
  })
  .catch((err) => console.error("MongoDB connection error:", err.message));