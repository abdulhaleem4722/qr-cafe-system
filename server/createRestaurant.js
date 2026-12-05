import dns from "dns";
import dotenv from "dotenv";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import Restaurant from "./models/Restaurant.js";
import User from "./models/User.js";

if (process.env.NODE_ENV !== "production") dns.setServers(["8.8.8.8", "1.1.1.1"]);
dotenv.config();

const [name, slug, adminEmail, adminPass, kitchenEmail, kitchenPass] = process.argv.slice(2);

if (!name || !slug || !adminEmail || !adminPass || !kitchenEmail || !kitchenPass) {
  console.log(
    'Istemal: node createRestaurant.js "Cafe ka naam" cafe-slug admin@email.com AdminPass kitchen@email.com KitchenPass'
  );
  process.exit(1);
}
if (adminPass.length < 8 || kitchenPass.length < 8) {
  console.log("Passwords kam az kam 8 characters ke hon");
  process.exit(1);
}
if (!/^[a-z0-9-]+$/.test(slug)) {
  console.log("Slug mein sirf chhote letters, numbers aur - hon");
  process.exit(1);
}

await mongoose.connect(process.env.MONGO_URI);

if (await Restaurant.exists({ slug })) {
  console.log("Is slug ka cafe pehle se maujood hai");
  await mongoose.disconnect();
  process.exit(1);
}

const restaurant = await Restaurant.create({ name, slug });

await User.create([
  { restaurantId: restaurant._id, name: "Admin", email: adminEmail, password: await bcrypt.hash(adminPass, 10), role: "admin" },
  { restaurantId: restaurant._id, name: "Kitchen", email: kitchenEmail, password: await bcrypt.hash(kitchenPass, 10), role: "kitchen" },
]);

console.log(`Cafe "${name}" ban gaya ✅  Link: /menu/${slug}/table/1`);
await mongoose.disconnect();