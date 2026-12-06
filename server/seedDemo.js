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
import Counter from "./models/Counter.js";
import ScanDay from "./models/ScanDay.js";

if (process.env.NODE_ENV !== "production") dns.setServers(["8.8.8.8", "1.1.1.1"]);
dotenv.config();

if (process.env.NODE_ENV === "production") {
  console.log("Demo data production par nahi chalta.");
  process.exit(1);
}

const SLUG = "chai-adda";
const DAYS = 14;
const TABLES = 12;
const DEMO_PASSWORD = "demo1234";
const OFFSET_MS = 5 * 60 * 60 * 1000; // Pakistan UTC+5
const DAY_MS = 24 * 60 * 60 * 1000;

const IMAGES = {
  "Doodh Patti Chai": "/chai.jpg",
  "Cold Coffee": "/coffee.jpg",
  "Samosa (2 pcs)": "/samosa.jpg",
  "French Fries": "/fries.jpg",
  "Zinger Burger": "/burger.jpg",
  "Chicken Tikka Pizza (Small)": "/pizza.jpg",
  "Creamy Alfredo Pasta": "/pasta.jpg",
};
// [naam, price, tafseel, emoji, tags, kitna bikta hai (1-10)]
const MENU = [
  { name: "Chai", icon: "☕", items: [
    ["Doodh Patti Chai", 90, "Kadak, garam doodh patti, bilkul desi andaaz", "☕", ["popular"], 10],
    ["Kashmiri Chai", 180, "Gulabi namkeen chai, badam aur pista ke saath", "🌸", ["popular"], 6],
    ["Masala Chai", 120, "Elaichi, adrak aur khushbudar masalon wali chai", "🫖", [], 5],
    ["Karak Chai", 130, "Gaadhi aur tez patti, ek dum karak", "🔥", [], 5],
    ["Chai Adda Special", 160, "Hamari khaas malai wali chai, upar se kesar", "✨", ["new"], 4],
    ["Green Tea", 100, "Halki aur tazgi bhari, sehat ke liye", "🍵", [], 1],
  ]},
  { name: "Coffee", icon: "🥤", items: [
    ["Cold Coffee", 320, "Thandi coffee, ice cream ke saath", "🧊", ["popular"], 6],
    ["Hot Coffee", 220, "Garam aur gaadhi, subah ki thakan door", "☕", [], 3],
    ["Caramel Latte", 350, "Meethay caramel ke saath creamy latte", "🍯", [], 3],
    ["Mocha Frappe", 400, "Chocolate aur coffee ka thanda mazaa", "🍫", ["new"], 3],
  ]},
  { name: "Snacks", icon: "🥟", items: [
    ["Samosa (2 pcs)", 80, "Aloo ke kararay samosay, imli chutney ke saath", "🥟", ["popular"], 9],
    ["Pakora Plate", 220, "Garam mix pakoray, pudina chutney ke saath", "🍤", [], 5],
    ["Bun Kabab", 180, "Desi bun kabab, chutney aur salad ke saath", "🍔", ["popular"], 7],
    ["Chicken Roll Paratha", 320, "Parathay mein lipta masaledar chicken", "🌯", [], 5],
    ["French Fries", 240, "Garam, karari fries", "🍟", [], 6],
    ["Dahi Bhallay", 200, "Narm bhallay, meethi dahi aur imli", "🥣", [], 2],
  ]},
  { name: "Fast Food", icon: "🍔", items: [
    ["Zinger Burger", 480, "Karari zinger, mayo aur lettuce", "🍔", ["popular", "spicy"], 8],
    ["Chicken Club Sandwich", 420, "Grilled chicken, anda aur taza sabziyan", "🥪", [], 4],
    ["Beef Burger", 520, "Juicy beef patty, cheese ke saath", "🍔", [], 3],
    ["Chicken Tikka Pizza (Small)", 750, "Tikka chicken, shimla mirch aur cheese", "🍕", [], 3],
    ["Loaded Fries", 380, "Cheese, chicken aur khaas sauce wali fries", "🧀", ["spicy"], 4],
    ["Chicken Wings (6 pcs)", 520, "Chatpatay, tez masalay wale wings", "🍗", ["spicy"], 3],
    ["Creamy Alfredo Pasta", 520, "Malaidar sauce mein pakka pasta, cheese ke saath", "🍝", ["new"], 5],
  ]},
  { name: "Desserts", icon: "🍰", items: [
    ["Gulab Jamun (2 pcs)", 150, "Garam, sheeray mein tar gulab jamun", "🍡", [], 3],
    ["Chocolate Brownie", 250, "Garam brownie, upar se ice cream", "🍫", ["popular"], 4],
    ["Kheer", 180, "Dhimi aanch par pakki malaidar kheer", "🥛", [], 2],
    ["Ice Cream Sundae", 280, "Teen scoop, chocolate sauce aur kuch crunchy", "🍨", [], 3],
  ]},
  { name: "Cold Drinks", icon: "🥤", items: [
    ["Cold Drink (Regular)", 120, "Pepsi, 7up ya Mirinda", "🥤", [], 7],
    ["Mint Margarita", 260, "Pudina aur lemon ka thanda cooler", "🍃", ["popular"], 5],
    ["Mango Shake", 320, "Taza aam ka gaadha shake", "🥭", [], 4],
    ["Lemon Soda", 180, "Chatpati, fizzy lemon soda", "🍋", [], 3],
    ["Oreo Shake", 360, "Oreo aur ice cream ka mazedar shake", "🥛", ["new"], 3],
  ]},
  { name: "Deals", icon: "🎁", items: [
    ["Chai + Samosa Deal", 150, "Doodh patti chai ke saath 2 samosay", "🎁", ["popular"], 8],
    ["Student Deal", 650, "Zinger burger, fries aur cold drink", "🎓", ["popular"], 5],
    ["Family Deal", 2200, "4 burger, 2 fries aur 4 cold drinks", "👨‍👩‍👧‍👦", [], 2],
  ]},
];

const NOTES = ["Kam cheeni", "Zyada mirch", "Bina pyaaz", "Jaldi please", "Chai alag cup mein"];
const HOURS = [[11, 2], [12, 4], [13, 5], [14, 3], [15, 3], [16, 6], [17, 8], [18, 8], [19, 7], [20, 8], [21, 9], [22, 8], [23, 5]];

// Har baar wohi data aaye, is liye seeded random
let seed = 20261205;
const rng = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const pickWeighted = (list, weightOf) => {
  const sum = list.reduce((s, x) => s + weightOf(x), 0);
  let r = rng() * sum;
  for (const x of list) {
    r -= weightOf(x);
    if (r <= 0) return x;
  }
  return list[list.length - 1];
};

await mongoose.connect(process.env.MONGO_URI);
console.log("MongoDB connected ✅");

// Sirf chai-adda saaf hota hai
const old = await Restaurant.findOne({ slug: SLUG });
if (old) {
  const rid = old._id;
  await Promise.all([
    Order.deleteMany({ restaurantId: rid }),
    MenuItem.deleteMany({ restaurantId: rid }),
    Category.deleteMany({ restaurantId: rid }),
    Table.deleteMany({ restaurantId: rid }),
    User.deleteMany({ restaurantId: rid }),
    Counter.deleteMany({ restaurantId: rid }),
    ScanDay.deleteMany({ restaurantId: rid }),
  ]);
  await Restaurant.deleteOne({ _id: rid });
}

const restaurant = await Restaurant.create({
  name: "Chai Adda",
  slug: SLUG,
  tagline: "Chai, Charcha aur Zaiqa",
  address: "Hyderabad, Sindh",
  phone: "0300-0000000",
  openingHours: "Rozana 11:00 AM – 2:00 AM",
  themeColor: "#b45309",
  currency: "Rs",
});
const restaurantId = restaurant._id;

const hash = await bcrypt.hash(DEMO_PASSWORD, 10);
await User.create([
  { restaurantId, name: "Admin", email: "admin@chaiadda.pk", password: hash, role: "admin" },
  { restaurantId, name: "Kitchen", email: "kitchen@chaiadda.pk", password: hash, role: "kitchen" },
]);

await Table.insertMany(Array.from({ length: TABLES }, (_, i) => ({ restaurantId, number: i + 1 })));

const catalog = [];
for (const [index, cat] of MENU.entries()) {
  const category = await Category.create({ restaurantId, name: cat.name, icon: cat.icon, sortOrder: index });
  const docs = await MenuItem.insertMany(
    cat.items.map(([name, price, description, emoji, tags]) => ({
      restaurantId,
      categoryId: category._id,
      name,
      price,
      description,
      emoji,
      tags,
      image: IMAGES[name] || "",
    }))
  );
  cat.items.forEach((item, i) => catalog.push({ doc: docs[i], weight: item[5] }));
}

// Pichle 14 din ke orders
const now = Date.now();
const localMidnight = new Date(now + OFFSET_MS);
localMidnight.setUTCHours(0, 0, 0, 0);
const todayStart = localMidnight.getTime() - OFFSET_MS;

const orders = [];
for (let d = DAYS - 1; d >= 0; d--) {
  const dayStart = todayStart - d * DAY_MS;
  const weekday = new Date(dayStart + OFFSET_MS).getUTCDay();
  const busyDay = [0, 5, 6].includes(weekday);
  const count = Math.round((busyDay ? 34 : 20) * (0.85 + rng() * 0.3));

  for (let n = 0; n < count; n++) {
    const hour = pickWeighted(HOURS, (h) => h[1])[0];
    const createdAt = new Date(dayStart + (hour * 60 + Math.floor(rng() * 60)) * 60000);
    if (createdAt.getTime() > now - 10 * 60000) continue;

    const lineCount = pickWeighted([[1, 35], [2, 40], [3, 18], [4, 7]], (x) => x[1])[0];
    const chosen = new Map();
    while (chosen.size < lineCount) {
      const pick = pickWeighted(catalog, (c) => c.weight);
      chosen.set(pick.doc._id.toString(), pick);
    }
    const items = [...chosen.values()].map(({ doc }) => ({
      menuItemId: doc._id,
      name: doc.name,
      price: doc.price,
      quantity: pickWeighted([[1, 70], [2, 22], [3, 8]], (x) => x[1])[0],
    }));

    orders.push({
      restaurantId,
      tableNumber: 1 + Math.floor(rng() * TABLES),
      items,
      total: items.reduce((s, i) => s + i.price * i.quantity, 0),
      note: rng() < 0.1 ? NOTES[Math.floor(rng() * NOTES.length)] : "",
      status: rng() < 0.04 ? "cancelled" : "served",
      createdAt,
    });
  }
}

orders.sort((a, b) => a.createdAt - b.createdAt);
orders.forEach((o, i) => (o.orderNumber = i + 1));
await Order.insertMany(orders);
await Counter.create({ restaurantId, seq: orders.length });

const dayKey = (ms) => new Date(ms + OFFSET_MS).toISOString().slice(0, 10);
const perDay = {};
for (const o of orders) {
  const k = dayKey(o.createdAt.getTime());
  perDay[k] = (perDay[k] || 0) + 1;
}
await ScanDay.insertMany(
  Object.entries(perDay).map(([day, n]) => ({
    restaurantId,
    day,
    count: Math.round(n * (1.7 + rng() * 0.8)),
  }))
);

const revenue = orders.filter((o) => o.status === "served").reduce((s, o) => s + o.total, 0);
console.log(`Chai Adda tayyar ✅`);
console.log(`  ${MENU.length} categories, ${catalog.length} items, ${TABLES} tables`);
console.log(`  ${orders.length} orders (${DAYS} din), kamai Rs ${revenue.toLocaleString("en-PK")}`);
console.log(`  Admin:   admin@chaiadda.pk   / ${DEMO_PASSWORD}`);
console.log(`  Kitchen: kitchen@chaiadda.pk / ${DEMO_PASSWORD}`);
console.log(`  Menu:    /menu/${SLUG}/table/5`);

await mongoose.disconnect();