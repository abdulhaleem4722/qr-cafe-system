import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    restaurantId: { type: mongoose.Schema.Types.ObjectId, ref: "Restaurant", required: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    password: { type: String, required: true },
    role: { type: String, enum: ["admin", "kitchen"], default: "kitchen" },
  },
  { timestamps: true }
);

userSchema.index({ restaurantId: 1, email: 1 }, { unique: true });

export default mongoose.model("User", userSchema);