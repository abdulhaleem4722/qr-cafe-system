import jwt from "jsonwebtoken";

export const protect = (roles = []) => (req, res, next) => {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;

  if (!token) {
    return res.status(401).json({ message: "Pehle login karen" });
  }

  try {
    const user = jwt.verify(token, process.env.JWT_SECRET);

    if (roles.length > 0 && !roles.includes(user.role)) {
      return res.status(403).json({ message: "Aap ko is ki ijazat nahi" });
    }

    req.user = user;
    next();
  } catch {
    res.status(401).json({ message: "Login expire ho gaya ya ghalat hai" });
  }
};