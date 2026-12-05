export const serverError = (res, err) => {
  console.error(err);
  res.status(500).json({ message: "Server mein masla aaya, dobara koshish karen" });
};