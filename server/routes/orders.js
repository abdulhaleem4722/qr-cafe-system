import express from "express";
import Restaurant from "../models/Restaurant.js";
import Table from "../models/Table.js";
import MenuItem from "../models/MenuItem.js";
import Order from "../models/Order.js";
import Counter from "../models/Counter.js";
import { protect } from "../middleware/auth.js";
import { serverError } from "../utils/serverError.js";

const router = express.Router();

const STATUSES = ["new", "preparing", "ready", "served", "cancelled"];

// Har cafe ke liye alag counter. Do orders ek saath aayen tab bhi number alag alag milta hai.
const nextOrderNumber = async (restaurantId) => {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const existing = await Counter.findOneAndUpdate(
        { restaurantId },
        { $inc: { seq: 1 } },
        { new: true }
      );
      if (existing) return existing.seq;

      // Pehli baar: maujooda sab se bare order number se aage chalo
      const last = await Order.findOne({ restaurantId })
        .sort("-orderNumber")
        .select("orderNumber")
        .lean();
      const created = await Counter.create({
        restaurantId,
        seq: (last?.orderNumber || 0) + 1,
      });
      return created.seq;
    } catch (err) {
      if (err.code !== 11000) throw err;
    }
  }
  throw new Error("Order number nahi ban saka");
};

// POST /api/orders/:slug  -> customer order deta hai
router.post("/:slug", async (req, res) => {
  try {
    const restaurant = await Restaurant.findOne({
      slug: req.params.slug,
      isActive: true,
    });
    if (!restaurant) {
      return res.status(404).json({ message: "Cafe nahi mila" });
    }

    const { tableNumber, items, note } = req.body;

    if (!tableNumber || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: "Table number aur items zaroori hain" });
    }
    if (typeof tableNumber !== "number" && typeof tableNumber !== "string") {
      return res.status(400).json({ message: "Table number ghalat hai" });
    }
    if (items.length > 50 || items.some((i) => !i || typeof i.menuItemId !== "string")) {
      return res.status(400).json({ message: "Items ghalat hain" });
    }

    const tableNo = Number(tableNumber);
    if (!Number.isInteger(tableNo) || tableNo < 1) {
      return res.status(400).json({ message: "Table number ghalat hai" });
    }
    const cleanNote = typeof note === "string" ? note.trim().slice(0, 200) : "";

    const table = await Table.findOne({
      restaurantId: restaurant._id,
      number: tableNo,
      isActive: true,
    });
    if (!table) {
      return res.status(400).json({ message: "Yeh table maujood nahi" });
    }

    const menuItems = await MenuItem.find({
      _id: { $in: items.map((i) => i.menuItemId) },
      restaurantId: restaurant._id,
      isAvailable: true,
    });

    const orderItems = [];
    let totalQty = 0;
    let total = 0;

    for (const i of items) {
      const found = menuItems.find((m) => m._id.equals(i.menuItemId));
      const quantity = Number(i.quantity);

      if (!found || !Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
        return res.status(400).json({ message: "Koi item ghalat ya available nahi hai" });
      }

      totalQty += quantity;
      orderItems.push({
        menuItemId: found._id,
        name: found.name,
        price: found.price,
        quantity,
      });
      total += found.price * quantity;
    }

    if (totalQty > 100) {
      return res.status(400).json({ message: "Ek order mein 100 se zyada items nahi ho sakte" });
    }

    const orderNumber = await nextOrderNumber(restaurant._id);

    const order = await Order.create({
      restaurantId: restaurant._id,
      tableNumber: table.number,
      orderNumber,
      items: orderItems,
      total,
      note: cleanNote,
    });

    req.app.get("io").to(`restaurant:${restaurant._id}`).emit("order:new", order);

    res.status(201).json(order);
  } catch (err) {
    if (err.name === "CastError") {
      return res.status(400).json({ message: "Item ki ID ghalat hai" });
    }
    serverError(res, err);
  }
});
// GET /api/orders/:slug  -> orders ki list (sirf staff)
router.get("/:slug", protect(["admin", "kitchen"]), async (req, res) => {
  try {
    const restaurant = await Restaurant.findOne({ slug: req.params.slug });
    if (!restaurant || !restaurant._id.equals(req.user.restaurantId)) {
      return res.status(404).json({ message: "Cafe nahi mila" });
    }

    const filter = { restaurantId: restaurant._id };
    if (req.query.active === "1") {
      filter.status = { $in: ["new", "preparing", "ready"] };
    } else if (typeof req.query.status === "string" && STATUSES.includes(req.query.status)) {
      filter.status = req.query.status;
    }

    const orders = await Order.find(filter).sort("-createdAt");
    res.json(orders);
  } catch (err) {
    serverError(res, err);
  }
});
// PATCH /api/orders/:slug/:orderId/status  -> status badalna (sirf staff)
router.patch("/:slug/:orderId/status", protect(["admin", "kitchen"]), async (req, res) => {
  try {
    const { status } = req.body;
    if (typeof status !== "string" || !STATUSES.includes(status)) {
      return res.status(400).json({ message: "Status ghalat hai" });
    }

    const restaurant = await Restaurant.findOne({ slug: req.params.slug });
    if (!restaurant || !restaurant._id.equals(req.user.restaurantId)) {
      return res.status(404).json({ message: "Cafe nahi mila" });
    }

    const order = await Order.findOneAndUpdate(
      { _id: req.params.orderId, restaurantId: restaurant._id },
      { status, cancelledBy: status === "cancelled" ? "staff" : "" },
      { new: true }
    );
    if (!order) {
      return res.status(404).json({ message: "Order nahi mila" });
    }

    req.app.get("io").to(`restaurant:${restaurant._id}`).emit("order:updated", order);

    res.json(order);
  } catch (err) {
    if (err.name === "CastError") {
      return res.status(400).json({ message: "Order ki ID ghalat hai" });
    }
    serverError(res, err);
  }
});

// GET /api/orders/:slug/track/:publicId  -> customer apna order status dekhta hai
router.get("/:slug/track/:publicId", async (req, res) => {
  try {
    const restaurant = await Restaurant.findOne({ slug: req.params.slug });
    if (!restaurant) {
      return res.status(404).json({ message: "Cafe nahi mila" });
    }

    const order = await Order.findOne({
      restaurantId: restaurant._id,
      publicId: req.params.publicId,
    });
    if (!order) {
      return res.status(404).json({ message: "Order nahi mila" });
    }

    res.json({
      orderNumber: order.orderNumber,
      tableNumber: order.tableNumber,
      status: order.status,
      cancelledBy: order.cancelledBy,
      items: order.items,
      total: order.total,
      note: order.note,
      createdAt: order.createdAt,
    });
  } catch (err) {
    serverError(res, err);
  }
});

// POST /api/orders/:slug/track/:publicId/cancel  -> customer apna order cancel karta hai
router.post("/:slug/track/:publicId/cancel", async (req, res) => {
  try {
    const restaurant = await Restaurant.findOne({ slug: req.params.slug });
    if (!restaurant) {
      return res.status(404).json({ message: "Cafe nahi mila" });
    }

    // Sirf "new" order cancel hota hai. Check aur badlao ek hi qadam mein hota hai.
    const order = await Order.findOneAndUpdate(
      { restaurantId: restaurant._id, publicId: req.params.publicId, status: "new" },
      { status: "cancelled", cancelledBy: "customer" },
      { new: true }
    );

    if (!order) {
      const existing = await Order.findOne({
        restaurantId: restaurant._id,
        publicId: req.params.publicId,
      }).select("status");

      if (!existing) return res.status(404).json({ message: "Order nahi mila" });
      if (existing.status === "cancelled") return res.json({ status: "cancelled" });

      return res.status(409).json({
        message: "Kitchen is order par kaam shuru kar chuka hai, ab cancel nahi ho sakta. Mehrbani kar ke staff se baat karen.",
        status: existing.status,
      });
    }

    req.app.get("io").to(`restaurant:${restaurant._id}`).emit("order:updated", order);
    res.json({ status: order.status });
  } catch (err) {
    serverError(res, err);
  }
});

export default router;