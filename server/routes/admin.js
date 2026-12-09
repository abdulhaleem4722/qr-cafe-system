import express from "express";
import Category from "../models/Category.js";
import MenuItem from "../models/MenuItem.js";
import Table from "../models/Table.js";
import { protect } from "../middleware/auth.js";
import Order from "../models/Order.js";
import { serverError } from "../utils/serverError.js";
import ScanDay from "../models/ScanDay.js";
import Restaurant from "../models/Restaurant.js";
const router = express.Router();
router.use(protect(["admin"]));

// Admin ki body sirf seedhi values (text, number, true/false) ho sakti hai.
// Objects ya arrays (jaise {"$ne": ""}) foran rok diye jate hain.
router.use((req, res, next) => {
  const body = req.body || {};
  if (Object.values(body).some((v) => v !== null && typeof v === "object")) {
    return res.status(400).json({ message: "Data ghalat hai" });
  }
  next();
});

const pick = (obj, keys) =>
  Object.fromEntries(keys.filter((k) => obj[k] !== undefined).map((k) => [k, obj[k]]));

const ALLOWED_TAGS = ["popular", "spicy", "new"];
const parseTags = (v) => [
  ...new Set(
    String(v ?? "")
      .split(",")
      .map((t) => t.trim().toLowerCase())
      .filter((t) => ALLOWED_TAGS.includes(t))
  ),
];

const cleanImage = (v) => {
  const s = typeof v === "string" ? v.trim().slice(0, 500) : "";
  return /^(https:\/\/|\/[^/])/.test(s) ? s : "";
};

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
    serverError(res, err);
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
    const name = String(req.body.name ?? "").trim().slice(0, 60);
    if (!name) return res.status(400).json({ message: "Category ka naam zaroori hai" });
    const icon = String(req.body.icon ?? "").trim().slice(0, 8);

    const count = await Category.countDocuments({ restaurantId: rid });
    const category = await Category.create({ restaurantId: rid, name, icon, sortOrder: count });
    res.status(201).json(category);
  })
);
router.patch(
  "/categories/:id",
  handle(async (req, res) => {
    const data = pick(req.body, ["name", "icon", "sortOrder", "isActive"]);
    if (data.name !== undefined) {
      data.name = String(data.name).trim().slice(0, 60);
      if (!data.name) return res.status(400).json({ message: "Category ka naam zaroori hai" });
    }
    if (data.icon !== undefined) data.icon = String(data.icon).trim().slice(0, 8);
    if (data.isActive !== undefined) data.isActive = data.isActive === true;
    if (data.sortOrder !== undefined) {
      data.sortOrder = Number(data.sortOrder);
      if (!Number.isFinite(data.sortOrder)) return res.status(400).json({ message: "Data ghalat hai" });
    }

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
    const { categoryId, name, description, price, image, emoji, tags } = req.body;

    if (typeof categoryId !== "string") return res.status(400).json({ message: "Category ghalat hai" });
    const category = await Category.findOne({ _id: categoryId, restaurantId: rid });
    if (!category) return res.status(400).json({ message: "Category ghalat hai" });

    const cleanName = String(name ?? "").trim().slice(0, 80);
    const cleanPrice = Number(price);
    if (!cleanName || !Number.isFinite(cleanPrice) || cleanPrice < 0) {
      return res.status(400).json({ message: "Naam aur sahi price zaroori hain" });
    }
    if (cleanPrice > 1000000) return res.status(400).json({ message: "Price bohat zyada hai" });

    const item = await MenuItem.create({
      restaurantId: rid,
      categoryId,
      name: cleanName,
      description: String(description ?? "").slice(0, 300),
      price: cleanPrice,
      image: cleanImage(image),
      emoji: String(emoji ?? "").trim().slice(0, 8),
      tags: parseTags(tags),
    });
    res.status(201).json(item);
  })
);

router.patch(
  "/items/:id",
  handle(async (req, res) => {
    const rid = req.user.restaurantId;
    const data = pick(req.body, [
      "name", "description", "price", "image", "isAvailable", "categoryId", "emoji", "tags",
    ]);

    if (data.name !== undefined) {
      data.name = String(data.name).trim().slice(0, 80);
      if (!data.name) return res.status(400).json({ message: "Naam zaroori hai" });
    }
    if (data.description !== undefined) data.description = String(data.description).slice(0, 300);
    if (data.emoji !== undefined) data.emoji = String(data.emoji).trim().slice(0, 8);
    if (data.tags !== undefined) data.tags = parseTags(data.tags);
    if (data.isAvailable !== undefined) data.isAvailable = data.isAvailable === true;
   if (data.image !== undefined) data.image = cleanImage(data.image);

    if (data.price !== undefined) {
      data.price = Number(data.price);
      if (!Number.isFinite(data.price) || data.price < 0 || data.price > 1000000) {
        return res.status(400).json({ message: "Price ghalat hai" });
      }
    }
    if (data.categoryId !== undefined) {
      if (typeof data.categoryId !== "string") return res.status(400).json({ message: "Category ghalat hai" });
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


// ---------- SALES / STATS ----------
// Pakistan ka waqt (UTC+5, DST nahi hota). Baad mein har cafe ke liye alag timezone ban sakti hai.
const OFFSET_MS = 5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const RANGE_DAYS = { today: 1, week: 7, month: 30 };

const startOfLocalDay = (daysAgo = 0) => {
  const local = new Date(Date.now() + OFFSET_MS);
  local.setUTCHours(0, 0, 0, 0);
  return new Date(local.getTime() - OFFSET_MS - daysAgo * DAY_MS);
};

router.get(
  "/stats",
  handle(async (req, res) => {
    const range = RANGE_DAYS[req.query.range] ? req.query.range : "today";
    const start = startOfLocalDay(RANGE_DAYS[range] - 1);

    const orders = await Order.find({
      restaurantId: req.user.restaurantId,
      createdAt: { $gte: start },
    })
      .sort("-createdAt")
      .lean();

    const sold = orders.filter((o) => o.status !== "cancelled");
    const revenue = sold.reduce((sum, o) => sum + o.total, 0);

    const itemMap = {};
    for (const o of sold) {
      for (const i of o.items) {
        const row = (itemMap[i.name] ||= { name: i.name, quantity: 0, revenue: 0 });
        row.quantity += i.quantity;
        row.revenue += i.quantity * i.price;
      }
    }

    const dayMap = {};
    for (const o of sold) {
      const day = new Date(new Date(o.createdAt).getTime() + OFFSET_MS).toISOString().slice(0, 10);
      const row = (dayMap[day] ||= { date: day, orders: 0, revenue: 0 });
      row.orders += 1;
      row.revenue += o.total;
    }

    const active = await Order.countDocuments({
  restaurantId: req.user.restaurantId,
  status: { $in: ["new", "preparing", "ready"] },
});

    res.json({
      range,
      totalOrders: sold.length,
      cancelled: orders.length - sold.length,
      revenue,
      averageOrder: sold.length ? Math.round(revenue / sold.length) : 0,
      topItems: Object.values(itemMap).sort((a, b) => b.quantity - a.quantity).slice(0, 5),
      byDay: Object.values(dayMap).sort((a, b) => a.date.localeCompare(b.date)),
      recentOrders: orders.slice(0, 30).map((o) => ({
        _id: o._id,
        orderNumber: o.orderNumber,
        tableNumber: o.tableNumber,
        status: o.status,
        total: o.total,
        itemCount: o.items.reduce((n, i) => n + i.quantity, 0),
        createdAt: o.createdAt,
      })),
    });
  })
);

// ---------- DASHBOARD ----------
const dayKey = (date) => new Date(new Date(date).getTime() + OFFSET_MS).toISOString().slice(0, 10);
const trend = (cur, prev) => (prev > 0 ? Math.round(((cur - prev) / prev) * 100) : null);
const sumTotal = (list) => list.reduce((s, o) => s + o.total, 0);

router.get(
  "/dashboard",
  handle(async (req, res) => {
    const rid = req.user.restaurantId;
    const days = req.query.range === "30" ? 30 : 7;
    const start = startOfLocalDay(days - 1);
    const prevStart = startOfLocalDay(days * 2 - 1);
    const startKey = dayKey(start);

    const [orders, scanDocs, active, newOrders] = await Promise.all([
      Order.find({ restaurantId: rid, createdAt: { $gte: prevStart } }).sort("-createdAt").lean(),
      ScanDay.find({ restaurantId: rid, day: { $gte: dayKey(prevStart) } }).lean(),
      Order.countDocuments({ restaurantId: rid, status: { $in: ["new", "preparing", "ready"] } }),
      Order.countDocuments({ restaurantId: rid, status: "new" }),
    ]);

    const soldCur = orders.filter((o) => o.createdAt >= start && o.status !== "cancelled");
    const soldPrev = orders.filter((o) => o.createdAt < start && o.status !== "cancelled");
    const scansCur = scanDocs.filter((s) => s.day >= startKey).reduce((n, s) => n + s.count, 0);
    const scansPrev = scanDocs.filter((s) => s.day < startKey).reduce((n, s) => n + s.count, 0);
    const revCur = sumTotal(soldCur);
    const revPrev = sumTotal(soldPrev);
    const avgCur = soldCur.length ? Math.round(revCur / soldCur.length) : 0;
    const avgPrev = soldPrev.length ? Math.round(revPrev / soldPrev.length) : 0;

    const byDay = new Map();
    for (let i = 0; i < days; i++) {
      const key = dayKey(new Date(start.getTime() + i * DAY_MS));
      byDay.set(key, { date: key, orders: 0, revenue: 0, scans: 0 });
    }
    for (const o of soldCur) {
      const row = byDay.get(dayKey(o.createdAt));
      if (row) {
        row.orders += 1;
        row.revenue += o.total;
      }
    }
    for (const s of scanDocs) {
      const row = byDay.get(s.day);
      if (row) row.scans = s.count;
    }
    const series = [...byDay.values()];

    const itemMap = new Map();
    for (const o of soldCur) {
      for (const i of o.items) {
        const k = String(i.menuItemId);
        const row = itemMap.get(k) || { id: k, name: i.name, quantity: 0, revenue: 0 };
        row.quantity += i.quantity;
        row.revenue += i.quantity * i.price;
        itemMap.set(k, row);
      }
    }
    const top = [...itemMap.values()].sort((a, b) => b.quantity - a.quantity).slice(0, 3);
    const menuDocs = top.length
      ? await MenuItem.find({ _id: { $in: top.map((t) => t.id) }, restaurantId: rid }).select("image emoji price").lean()
      : [];
    const topItems = top.map((t) => {
      const m = menuDocs.find((d) => String(d._id) === t.id);
      return {
        ...t,
        image: m?.image || "",
        emoji: m?.emoji || "",
        price: m?.price ?? Math.round(t.revenue / t.quantity),
      };
    });

    res.json({
      range: days,
      cards: {
        scans: { value: scansCur, trend: trend(scansCur, scansPrev), spark: series.map((s) => s.scans) },
        orders: { value: soldCur.length, trend: trend(soldCur.length, soldPrev.length), spark: series.map((s) => s.orders) },
        revenue: { value: revCur, trend: trend(revCur, revPrev), spark: series.map((s) => s.revenue) },
        average: {
          value: avgCur,
          trend: trend(avgCur, avgPrev),
          spark: series.map((s) => (s.orders ? Math.round(s.revenue / s.orders) : 0)),
        },
      },
      series,
      topItems,
      active,
      newOrders,
      recentOrders: orders.slice(0, 5).map((o) => ({
        _id: o._id,
        orderNumber: o.orderNumber,
        tableNumber: o.tableNumber,
        status: o.status,
        total: o.total,
        items: o.items.map((i) => `${i.quantity} ${i.name}`).join(", "),
      })),
    });
  })
);

// ---------- SETTINGS ----------
const settingsImage = (v) => {
  const s = typeof v === "string" ? v.trim().slice(0, 500) : "";
  return /^(https:\/\/|\/[^/])/.test(s) ? s : "";
};

const settingsOf = (r) => ({
  name: r.name,
  slug: r.slug,
  tagline: r.tagline || "",
  address: r.address || "",
  phone: r.phone || "",
  openingHours: r.openingHours || "",
  themeColor: r.themeColor || "#b45309",
  currency: r.currency || "Rs",
  logo: r.logo || "",
  coverImage: r.coverImage || "",
  isOpen: r.isOpen !== false,
});

router.get(
  "/settings",
  handle(async (req, res) => {
    const r = await Restaurant.findById(req.user.restaurantId);
    if (!r) return res.status(404).json({ message: "Cafe nahi mila" });
    res.json(settingsOf(r));
  })
);

router.patch(
  "/settings",
  handle(async (req, res) => {
    const body = req.body || {};
    const data = {};

    if (body.name !== undefined) {
      const v = String(body.name).trim().slice(0, 60);
      if (!v) return res.status(400).json({ message: "Cafe ka naam zaroori hai" });
      data.name = v;
    }
    for (const [key, max] of [["tagline", 80], ["address", 200], ["phone", 30], ["openingHours", 60]]) {
      if (body[key] !== undefined) data[key] = String(body[key]).trim().slice(0, max);
    }
    if (body.themeColor !== undefined) {
      if (!/^#[0-9a-fA-F]{6}$/.test(String(body.themeColor))) {
        return res.status(400).json({ message: "Rang ka code ghalat hai" });
      }
      data.themeColor = body.themeColor;
    }
    if (body.isOpen !== undefined) data.isOpen = body.isOpen === true;
    if (body.logo !== undefined) data.logo = settingsImage(body.logo);
    if (body.coverImage !== undefined) data.coverImage = settingsImage(body.coverImage);

    const r = await Restaurant.findByIdAndUpdate(req.user.restaurantId, data, { new: true, runValidators: true });
    if (!r) return res.status(404).json({ message: "Cafe nahi mila" });
    res.json(settingsOf(r));
  })
);

// ---------- ORDERS KI LIST (admin) ----------
router.get(
  "/orders",
  handle(async (req, res) => {
    const limit = 20;
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const filter = { restaurantId: req.user.restaurantId };

    const status = typeof req.query.status === "string" ? req.query.status : "";
    if (status === "active") filter.status = { $in: ["new", "preparing", "ready"] };
    else if (["new", "preparing", "ready", "served", "cancelled"].includes(status)) filter.status = status;

    const q = typeof req.query.q === "string" ? req.query.q.trim().slice(0, 10) : "";
    if (/^\d+$/.test(q)) {
      const n = Number(q);
      filter.$or = [{ orderNumber: n }, { tableNumber: n }];
    }

    const [total, orders] = await Promise.all([
      Order.countDocuments(filter),
      Order.find(filter).sort("-createdAt").skip((page - 1) * limit).limit(limit).lean(),
    ]);

    res.json({
      orders: orders.map((o) => ({
        _id: o._id,
        orderNumber: o.orderNumber,
        tableNumber: o.tableNumber,
        status: o.status,
        total: o.total,
        note: o.note,
        cancelledBy: o.cancelledBy,
        createdAt: o.createdAt,
        items: o.items.map((i) => ({ name: i.name, quantity: i.quantity, price: i.price })),
      })),
      total,
      page,
      pages: Math.max(1, Math.ceil(total / limit)),
    });
  })
);


// ---------- BELL / SIDEBAR KI GINTI ----------
router.get(
  "/summary",
  handle(async (req, res) => {
    const rid = req.user.restaurantId;
    const [newOrders, active] = await Promise.all([
      Order.countDocuments({ restaurantId: rid, status: "new" }),
      Order.countDocuments({ restaurantId: rid, status: { $in: ["new", "preparing", "ready"] } }),
    ]);
    res.json({ newOrders, active });
  })
);

export default router;