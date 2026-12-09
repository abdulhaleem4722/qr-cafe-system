import mongoose from "mongoose";

const restaurantSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    logo: { type: String, default: "" },
    address: { type: String, default: "" },
    phone: { type: String, default: "" },
    tagline: { type: String, default: "" },
    openingHours: { type: String, default: "" },
    coverImage: { type: String, default: "" },
    themeColor: { type: String, default: "#d97706" },
    currency: { type: String, default: "Rs" },
    isActive: { type: Boolean, default: true },
    isOpen: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export default mongoose.model("Restaurant", restaurantSchema);
