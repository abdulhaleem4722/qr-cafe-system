import express from "express";
import Restaurant from "../models/Restaurant.js";
import Category from "../models/Category.js";
import MenuItem from "../models/MenuItem.js";
import { serverError } from "../utils/serverError.js";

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

export default router;
