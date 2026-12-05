import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api";

export default function Login() {
  const navigate = useNavigate();
 const [form, setForm] = useState({
  slug: localStorage.getItem("lastCafe") || "chai-adda",
  email: "",
  password: "",
});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const { data } = await api.post("/auth/login", form);
      localStorage.setItem("lastCafe", data.restaurant.slug);
      localStorage.setItem(
        "auth",
        JSON.stringify({
          token: data.token,
          user: data.user,
          slug: data.restaurant.slug,
          restaurantName: data.restaurant.name,
        })
      );
     navigate(data.user.role === "admin" ? "/admin" : "/kitchen");
    } catch (err) {
      setError(err.response?.data?.message || "Server se connect nahi hua");
    } finally {
      setLoading(false);
    }
  };

  const inputClass =
    "w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-amber-500";

  return (
    <div className="min-h-screen flex items-center justify-center bg-amber-50 px-4">
      <form onSubmit={handleSubmit} className="w-full max-w-sm bg-white rounded-2xl shadow p-6 space-y-4">
        <h1 className="text-2xl font-bold text-amber-700 text-center">Staff Login</h1>

        <div>
          <label className="text-sm text-gray-600">Cafe</label>
          <input name="slug" value={form.slug} onChange={handleChange} className={inputClass} required />
        </div>
        <div>
          <label className="text-sm text-gray-600">Email</label>
          <input name="email" type="email" value={form.email} onChange={handleChange} className={inputClass} required />
        </div>
        <div>
          <label className="text-sm text-gray-600">Password</label>
          <input name="password" type="password" value={form.password} onChange={handleChange} className={inputClass} required />
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-lg bg-amber-600 py-2 font-medium text-white hover:bg-amber-700 disabled:opacity-60"
        >
          {loading ? "Login ho raha hai..." : "Login"}
        </button>
      </form>
    </div>
  );
}