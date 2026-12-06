import dns from "dns";
import dotenv from "dotenv";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";

import Restaurant from "./models/Restaurant.js";
import User from "./models/User.js";
import Category from "./models/Category.js";
import MenuItem from "./models/MenuItem.js";
import Table from "./models/Table.js";
import Order from "./models/Order.js";
import ScanDay from "./models/ScanDay.js";

dns.setServers(["8.8.8.8", "1.1.1.1"]);
dotenv.config();

const IMAGES = {
  "Doodh Patti Chai": "/chai.jpg",
  "Cold Coffee": "/coffee.jpg",
  "Samosa (2 pcs)": "/samosa.jpg",
  "French Fries": "/fries.jpg",
  "Zinger Burger": "/burger.jpg",
  "Chicken Tikka Pizza (Small)": "/pizza.jpg",
  "Creamy Alfredo Pasta": "/pasta.jpg",
};
const menu = {
  "Chai": [
    ["Doodh Patti Chai", 80, "Garam, kadak doodh patti chai"],
    ["Kashmiri Chai", 150, "Gulabi namkeen chai, badam aur pista ke saath"],
    ["Masala Chai", 100, "Elaichi aur adrak wali chai"],
    ["Karak Chai", 120, "GaaDhi, tez patti wali chai"],
  ],
  "Snacks": [
    ["Samosa (2 pcs)", 80, "Aloo ke crispy samosay"],
    ["Pakora Plate", 200, "Mix pakoray, chutney ke saath"],
    ["Bun Kabab", 180, "Desi bun kabab, chutney aur salad"],
    ["French Fries", 220, "Garam crispy fries"],
  ],
  "Fast Food": [
    ["Zinger Burger", 450, "Crispy zinger, mayo aur lettuce"],
    ["Chicken Sandwich", 350, "Grilled chicken club sandwich"],
    ["Chicken Roll Paratha", 300, "Paratha roll, imli chutney"],
    ["Pizza (Small)", 650, "Chicken tikka pizza"],
    ["Creamy Alfredo Pasta", 520, "Malaidar sauce mein pakka pasta, cheese ke saath", "🍝", ["new"], 5],
  ],
  "Cold Drinks": [
    ["Cold Drink (Regular)", 100, "Pepsi / 7up / Mirinda"],
    ["Mint Margarita", 250, "Pudina lemon cooler"],
    ["Mango Shake", 300, "Fresh aam ka shake"],
    ["Cold Coffee", 350, "Thanda coffee, ice cream ke saath"],
  ],
};

async function seed() {
  await mongoose.connect(process.env.MONGO_URI);
  console.log("MongoDB connected ✅");

  // Development ke liye: purana data saaf karen
  await Promise.all([
    Restaurant.deleteMany({}),
    User.deleteMany({}),
    Category.deleteMany({}),
    MenuItem.deleteMany({}),
    Table.deleteMany({}),
    Order.deleteMany({}),
  ]);

  const restaurant = await Restaurant.create({
    name: "Demo Chai Cafe",
    slug: "demo-cafe",
    address: "Hyderabad, Sindh",
    phone: "0300-0000000",
    themeColor: "#d97706",
  });

  const adminPass = await bcrypt.hash("admin123", 10);
  const kitchenPass = await bcrypt.hash("kitchen123", 10);

  await User.create([
    { restaurantId: restaurant._id, name: "Cafe Admin", email: "admin@demo.com", password: adminPass, role: "admin" },
    { restaurantId: restaurant._id, name: "Kitchen Staff", email: "kitchen@demo.com", password: kitchenPass, role: "kitchen" },
  ]);

  let order = 0;
  for (const [catName, items] of Object.entries(menu)) {
    const category = await Category.create({
      restaurantId: restaurant._id,
      name: catName,
      sortOrder: order++,
    });

    await MenuItem.insertMany(
      items.map(([name, price, description]) => ({
        restaurantId: restaurant._id,
        categoryId: category._id,
        name,
        price,
        description,
      }))
    );
  }

  await Table.insertMany(
    Array.from({ length: 10 }, (_, i) => ({
      restaurantId: restaurant._id,
      number: i + 1,
    }))
  );

  console.log("Seed complete ✅  (1 cafe, 2 users, 4 categories, 16 items, 10 tables)");
  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error("Seed error:", err.message);
  process.exit(1);
});