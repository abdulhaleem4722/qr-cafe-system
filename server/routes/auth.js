import express from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import Restaurant from "../models/Restaurant.js";
import User from "../models/User.js";
import { serverError } from "../utils/serverError.js";

const router = express.Router();

// POST /api/auth/login
router.post("/login", async (req, res) => {
  try {
    const { slug, email, password } = req.body;

    if ([slug, email, password].some((v) => typeof v !== "string")) {
  return res.status(400).json({ message: "Data ghalat hai" });
}
    if (!slug || !email || !password) {
      return res.status(400).json({ message: "Cafe, email aur password zaroori hain" });
    }

    const restaurant = await Restaurant.findOne({ slug, isActive: true });
    const user = restaurant
      ? await User.findOne({ restaurantId: restaurant._id, email: email.toLowerCase() })
      : null;

    const ok = user && (await bcrypt.compare(password, user.password));
    if (!ok) {
      return res.status(401).json({ message: "Email ya password ghalat hai" });
    }

    const token = jwt.sign(
      { id: user._id, restaurantId: restaurant._id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: "12h" }
    );

    res.json({
      token,
      user: { name: user.name, role: user.role },
      restaurant: { name: restaurant.name, slug: restaurant.slug },
    });
  } catch (err) {
    serverError(res, err);
  }
});

export default router;