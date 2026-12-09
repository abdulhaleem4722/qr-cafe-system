import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, getAuth } from "../api";
import PageHeader from "../components/PageHeader";

const inputCls =
  "w-full rounded-xl border border-white/10 bg-night-800 px-3 py-2.5 text-sm text-white outline-none placeholder:text-slate-500 focus:border-gold-400";
const COLORS = ["#b45309", "#dc2626", "#16a34a", "#2563eb", "#7c3aed", "#0f766e", "#db2777", "#334155"];

export default function Settings() {
  const navigate = useNavigate();
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    api
      .get("/admin/settings")
      .then(({ data }) => setForm(data))
      .catch((err) => {
        if ([401, 403].includes(err.response?.status)) {
          localStorage.removeItem("auth");
          navigate("/login");
        } else {
          setError("Settings could not be loaded");
        }
      });
  }, []);

  const set = (k) => (e) => {
    setSaved(false);
    setForm({ ...form, [k]: e.target.value });
  };

  const save = async (e) => {
    e.preventDefault();
    setError("");
    setSaved(false);
    setSaving(true);
    try {
      const { data } = await api.patch("/admin/settings", {
        name: form.name,
        tagline: form.tagline,
        address: form.address,
        phone: form.phone,
        openingHours: form.openingHours,
        themeColor: form.themeColor,
        isOpen: form.isOpen,
      });
      setForm(data);
      const stored = getAuth();
      if (stored) localStorage.setItem("auth", JSON.stringify({ ...stored, restaurantName: data.name }));
      window.dispatchEvent(new CustomEvent("cafe-updated", { detail: { isOpen: data.isOpen } }));
      setSaved(true);
    } catch (err) {
      setError(err.response?.data?.message || "Settings could not be saved");
    } finally {
      setSaving(false);
    }
  };

  if (!form) {
    return (
      <div className="mx-auto max-w-3xl">
        <PageHeader title="Settings" />
        {error ? <p className="rounded-xl bg-red-500/10 p-3 text-sm text-red-300">{error}</p> : <div className="h-64 animate-pulse rounded-2xl bg-night-800" />}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Settings" subtitle="Cafe ki maloomat aur customer menu ki shakal" />

      <form onSubmit={save} className="space-y-5">
        <section className="space-y-4 rounded-2xl bg-night-900 p-5 ring-1 ring-white/10">
          <h2 className="font-bold text-white">🏪 Cafe info</h2>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-400">Cafe name</label>
            <input value={form.name} onChange={set("name")} maxLength={60} required className={inputCls} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-400">Tagline</label>
            <input value={form.tagline} onChange={set("tagline")} maxLength={80} className={inputCls} placeholder="Chai, Charcha aur Zaiqa" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-400">Phone</label>
              <input value={form.phone} onChange={set("phone")} maxLength={30} className={inputCls} placeholder="0300-0000000" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-400">Opening hours</label>
              <input value={form.openingHours} onChange={set("openingHours")} maxLength={60} className={inputCls} placeholder="Daily 11:00 AM - 2:00 AM" />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-400">Address</label>
            <input value={form.address} onChange={set("address")} maxLength={200} className={inputCls} placeholder="Hyderabad, Sindh" />
          </div>
        </section>

        <section className="space-y-4 rounded-2xl bg-night-900 p-5 ring-1 ring-white/10">
          <h2 className="font-bold text-white">🎨 Customer menu colour</h2>
          <div className="flex flex-wrap items-center gap-2">
            {COLORS.map((c) => (
              <button
                type="button"
                key={c}
                onClick={() => {
                  setSaved(false);
                  setForm({ ...form, themeColor: c });
                }}
                className={`h-9 w-9 rounded-full ring-2 ${form.themeColor.toLowerCase() === c ? "ring-white" : "ring-transparent"}`}
                style={{ backgroundColor: c }}
                aria-label={c}
              />
            ))}
            <input
              type="color"
              value={/^#[0-9a-fA-F]{6}$/.test(form.themeColor) ? form.themeColor : "#b45309"}
              onChange={set("themeColor")}
              className="h-9 w-12 cursor-pointer rounded-lg border-0 bg-transparent"
            />
          </div>

          <div className="overflow-hidden rounded-2xl text-white" style={{ background: `linear-gradient(135deg, ${form.themeColor}, ${form.themeColor}cc)` }}>
            <div className="p-5">
              <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-semibold">🪑 Table 5</span>
              <p className="mt-4 text-2xl font-extrabold">{form.name || "Cafe name"}</p>
              <p className="text-sm opacity-90">{form.tagline || "Your tagline"}</p>
            </div>
          </div>
          <p className="text-xs text-slate-500">Yeh customer menu ke header ka namoona hai.</p>
        </section>

        <section className="flex items-center justify-between gap-4 rounded-2xl bg-night-900 p-5 ring-1 ring-white/10">
          <div>
            <h2 className="font-bold text-white">🔓 Accepting orders</h2>
            <p className="text-sm text-slate-400">Band karne par customers menu dekh sakte hain, order nahi de sakte.</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={form.isOpen}
            onClick={() => {
              setSaved(false);
              setForm({ ...form, isOpen: !form.isOpen });
            }}
            className={`relative h-7 w-12 shrink-0 rounded-full transition ${form.isOpen ? "bg-emerald-500" : "bg-slate-600"}`}
          >
            <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white transition-all ${form.isOpen ? "left-[1.5rem]" : "left-0.5"}`} />
          </button>
        </section>

        {error && <p className="rounded-xl bg-red-500/10 p-3 text-sm text-red-300 ring-1 ring-red-400/30">{error}</p>}
        {saved && <p className="rounded-xl bg-emerald-500/10 p-3 text-sm text-emerald-300 ring-1 ring-emerald-400/30">✓ Saved. Customer menu par naya naam aur rang lag gaya.</p>}

        <button type="submit" disabled={saving} className="rounded-xl bg-gradient-to-r from-gold-400 to-gold-500 px-6 py-3 font-bold text-night-950 disabled:opacity-60">
          {saving ? "Saving..." : "Save changes"}
        </button>
      </form>
    </div>
  );
}