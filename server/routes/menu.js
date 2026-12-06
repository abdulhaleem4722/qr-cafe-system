import express from "express";
import Restaurant from "../models/Restaurant.js";
import Category from "../models/Category.js";
import MenuItem from "../models/MenuItem.js";
import { serverError } from "../utils/serverError.js";
import ScanDay from "../models/ScanDay.js";

const router = express.Router();

// GET /api/menu/:slug  -> cafe ka poora menu
router.get("/:slug", async (req, res) => {
  try {
    const restaurant = await Restaurant.findOne({
      slug: req.params.slug,
      isActive: true,
    });
    if (!restaurant) {
      return res.status(404).json({ message: "Cafe nahi mila" });
    }

    const categories = await Category.find({
      restaurantId: restaurant._id,
      isActive: true,
    }).sort("sortOrder");

    const items = await MenuItem.find({ restaurantId: restaurant._id });

    const menu = categories.map((cat) => ({
      _id: cat._id,
      name: cat.name,
      icon: cat.icon,
      items: items.filter((item) => item.categoryId.equals(cat._id)),
    }));

    res.json({
      restaurant: {
        name: restaurant.name,
        slug: restaurant.slug,
        logo: restaurant.logo,
        address: restaurant.address,
        phone: restaurant.phone,
        themeColor: restaurant.themeColor,
        tagline: restaurant.tagline,
        openingHours: restaurant.openingHours,
        coverImage: restaurant.coverImage,
        currency: restaurant.currency,
      },
      menu,
    });
  } catch (err) {
    serverError(res, err);
  }
});


// POST /api/menu/:slug/scan  -> customer ne QR scan kar ke menu khola (roz ki ginti)
router.post("/:slug/scan", async (req, res) => {
  try {
    const restaurant = await Restaurant.findOne({ slug: req.params.slug, isActive: true }).select("_id");
    if (!restaurant) return res.status(404).json({ message: "Cafe nahi mila" });

    const day = new Date(Date.now() + 5 * 60 * 60 * 1000).toISOString().slice(0, 10);
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        await ScanDay.updateOne({ restaurantId: restaurant._id, day }, { $inc: { count: 1 } }, { upsert: true });
        break;
      } catch (err) {
        if (err.code !== 11000) throw err;
      }
    }
    res.json({ ok: true });
  } catch (err) {
    serverError(res, err);
  }
});

export default router;
