import express from "express";
import Category from "../models/Category.js";
import MenuItem from "../models/MenuItem.js";
import Table from "../models/Table.js";
import { protect } from "../middleware/auth.js";

const router = express.Router();
router.use(protect(["admin"]));

const pick = (obj, keys) =>
  Object.fromEntries(keys.filter((k) => obj[k] !== undefined).map((k) => [k, obj[k]]));

const handle = (fn) => async (req, res) => {
  try {
    await fn(req, res);
  } catch (err) {
    if (err.name === "CastError" || err.name === "ValidationError") {
      return res.status(400).json({ message: "Data ghalat hai" });
    }
    if (err.code === 11000) {
      return res.status(409).json({ message: "Yeh pehle se maujood hai" });
    }
    res.status(500).json({ message: err.message });
  }
};

// ---------- MENU (categories + items, available aur unavailable dono) ----------
router.get(
  "/menu",
  handle(async (req, res) => {
    const rid = req.user.restaurantId;
    const categories = await Category.find({ restaurantId: rid }).sort("sortOrder");
    const items = await MenuItem.find({ restaurantId: rid }).sort("name");
    res.json(
      categories.map((c) => ({
        ...c.toObject(),
        items: items.filter((i) => i.categoryId.equals(c._id)),
      }))
    );
  })
);

// ---------- CATEGORIES ----------
router.post(
  "/categories",
  handle(async (req, res) => {
    const rid = req.user.restaurantId;
    const name = (req.body.name || "").trim();
    if (!name) return res.status(400).json({ message: "Category ka naam zaroori hai" });

    const count = await Category.countDocuments({ restaurantId: rid });
    const category = await Category.create({ restaurantId: rid, name, sortOrder: count });
    res.status(201).json(category);
  })
);

router.patch(
  "/categories/:id",
  handle(async (req, res) => {
    const data = pick(req.body, ["name", "sortOrder", "isActive"]);
    const category = await Category.findOneAndUpdate(
      { _id: req.params.id, restaurantId: req.user.restaurantId },
      data,
      { new: true, runValidators: true }
    );
    if (!category) return res.status(404).json({ message: "Category nahi mili" });
    res.json(category);
  })
);

router.delete(
  "/categories/:id",
  handle(async (req, res) => {
    const rid = req.user.restaurantId;
    const hasItems = await MenuItem.exists({ restaurantId: rid, categoryId: req.params.id });
    if (hasItems) {
      return res.status(400).json({ message: "Pehle is category ke items hatayen" });
    }
    const result = await Category.deleteOne({ _id: req.params.id, restaurantId: rid });
    if (result.deletedCount === 0) return res.status(404).json({ message: "Category nahi mili" });
    res.json({ message: "Category hata di gayi" });
  })
);

// ---------- ITEMS ----------
router.post(
  "/items",
  handle(async (req, res) => {
    const rid = req.user.restaurantId;
    const { categoryId, name, description, price, image } = req.body;

    const category = await Category.findOne({ _id: categoryId, restaurantId: rid });
    if (!category) return res.status(400).json({ message: "Category ghalat hai" });

    const cleanName = (name || "").trim();
    const cleanPrice = Number(price);
    if (!cleanName || !Number.isFinite(cleanPrice) || cleanPrice < 0) {
      return res.status(400).json({ message: "Naam aur sahi price zaroori hain" });
    }

    const item = await MenuItem.create({
      restaurantId: rid,
      categoryId,
      name: cleanName,
      description: description || "",
      price: cleanPrice,
      image: image || "",
    });
    res.status(201).json(item);
  })
);

router.patch(
  "/items/:id",
  handle(async (req, res) => {
    const rid = req.user.restaurantId;
    const data = pick(req.body, ["name", "description", "price", "image", "isAvailable", "categoryId"]);

    if (data.price !== undefined) {
      data.price = Number(data.price);
      if (!Number.isFinite(data.price) || data.price < 0) {
        return res.status(400).json({ message: "Price ghalat hai" });
      }
    }
    if (data.categoryId) {
      const category = await Category.findOne({ _id: data.categoryId, restaurantId: rid });
      if (!category) return res.status(400).json({ message: "Category ghalat hai" });
    }

    const item = await MenuItem.findOneAndUpdate(
      { _id: req.params.id, restaurantId: rid },
      data,
      { new: true, runValidators: true }
    );
    if (!item) return res.status(404).json({ message: "Item nahi mila" });
    res.json(item);
  })
);

router.delete(
  "/items/:id",
  handle(async (req, res) => {
    const result = await MenuItem.deleteOne({
      _id: req.params.id,
      restaurantId: req.user.restaurantId,
    });
    if (result.deletedCount === 0) return res.status(404).json({ message: "Item nahi mila" });
    res.json({ message: "Item hata diya gaya" });
  })
);

// ---------- TABLES ----------
router.get(
  "/tables",
  handle(async (req, res) => {
    res.json(await Table.find({ restaurantId: req.user.restaurantId }).sort("number"));
  })
);

router.post(
  "/tables",
  handle(async (req, res) => {
    const number = Number(req.body.number);
    if (!Number.isInteger(number) || number < 1 || number > 500) {
      return res.status(400).json({ message: "Table number 1 se 500 ke beech ho" });
    }
    const table = await Table.create({ restaurantId: req.user.restaurantId, number });
    res.status(201).json(table);
  })
);

router.delete(
  "/tables/:id",
  handle(async (req, res) => {
    const result = await Table.deleteOne({
      _id: req.params.id,
      restaurantId: req.user.restaurantId,
    });
    if (result.deletedCount === 0) return res.status(404).json({ message: "Table nahi mili" });
    res.json({ message: "Table hata di gayi" });
  })
);

export default router;