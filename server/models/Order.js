import mongoose from "mongoose";
import crypto from "crypto";

const orderItemSchema = new mongoose.Schema(
  {
    menuItemId: { type: mongoose.Schema.Types.ObjectId, ref: "MenuItem" },
    name: { type: String, required: true },
    price: { type: Number, required: true },
    quantity: { type: Number, required: true, min: 1 },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    restaurantId: { type: mongoose.Schema.Types.ObjectId, ref: "Restaurant", required: true },
    tableNumber: { type: Number, required: true },
    orderNumber: { type: Number, required: true },
    publicId: { type: String, default: () => crypto.randomUUID(), unique: true, sparse: true },
    items: { type: [orderItemSchema], required: true },
    total: { type: Number, required: true },
    note: { type: String, default: "" },
    status: {
      type: String,
      enum: ["new", "preparing", "ready", "served", "cancelled"],
      default: "new",
    },
    cancelledBy: { type: String, enum: ["", "customer", "staff"], default: "" },
  },
  { timestamps: true }
);

export default mongoose.model("Order", orderSchema);