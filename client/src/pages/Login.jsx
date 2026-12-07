import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api";

const inputCls =
  "w-full rounded-xl border border-white/10 bg-night-800 px-4 py-3 text-sm text-white outline-none placeholder:text-slate-500 focus:border-gold-400";

export default function Login() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    slug: localStorage.getItem("lastCafe") || "chai-adda",
    email: "",
    password: "",
  });
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [logoOk, setLogoOk] = useState(true);

  // Login page kholte hi purani session khatam
  useEffect(() => {
    localStorage.removeItem("auth");
  }, []);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const { data } = await api.post("/auth/login", {
        slug: form.slug.trim().toLowerCase(),
        email: form.email.trim(),
        password: form.password,
      });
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

  return (
    <div className="flex min-h-screen items-center justify-center bg-night-950 px-4 py-8">
      <form onSubmit={handleSubmit} autoComplete="off" className="w-full max-w-sm space-y-4 rounded-3xl bg-night-900 p-6 ring-1 ring-white/10">
        <div className="flex flex-col items-center pb-2 text-center">
          {logoOk ? (
            <img src="/logo.png" alt="" className="h-16 w-16 object-contain" onError={() => setLogoOk(false)} />
          ) : (
            <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-gold-300 to-gold-500 text-3xl">☕</span>
          )}
          <h1 className="mt-3 text-2xl font-extrabold text-white">Staff Login</h1>
          <p className="text-sm text-slate-400">Cafe ka admin ya kitchen account</p>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-400">Cafe</label>
          <input name="slug" value={form.slug} onChange={handleChange} autoComplete="off" autoCapitalize="none" required className={inputCls} placeholder="chai-adda" />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-400">Email</label>
          <input name="email" type="email" value={form.email} onChange={handleChange} autoComplete="off" autoCapitalize="none" required className={inputCls} placeholder="admin@yourcafe.com" />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-400">Password</label>
          <div className="relative">
            <input
              name="password"
              type={show ? "text" : "password"}
              value={form.password}
              onChange={handleChange}
              autoComplete="new-password"
              required
              className={`${inputCls} pr-16`}
            />
            <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-gold-400">
              {show ? "Hide" : "Show"}
            </button>
          </div>
        </div>

        {error && <p className="rounded-xl bg-red-500/10 p-3 text-sm text-red-300 ring-1 ring-red-400/30">{error}</p>}

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-xl bg-gradient-to-r from-gold-400 to-gold-500 py-3 font-bold text-night-950 disabled:opacity-60"
        >
          {loading ? "Login ho raha hai..." : "Login"}
        </button>
      </form>
    </div>
  );
}