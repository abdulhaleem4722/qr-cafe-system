import mongoose from "mongoose";

const scanDaySchema = new mongoose.Schema({
  restaurantId: { type: mongoose.Schema.Types.ObjectId, ref: "Restaurant", required: true },
  day: { type: String, required: true },
  count: { type: Number, default: 0 },
});

scanDaySchema.index({ restaurantId: 1, day: 1 }, { unique: true });

export default mongoose.model("ScanDay", scanDaySchema);