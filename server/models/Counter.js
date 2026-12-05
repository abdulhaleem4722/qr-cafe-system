import mongoose from "mongoose";

const counterSchema = new mongoose.Schema({
  restaurantId: { type: mongoose.Schema.Types.ObjectId, required: true, unique: true },
  seq: { type: Number, default: 0 },
});

export default mongoose.model("Counter", counterSchema);