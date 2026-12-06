import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api";
import PageHeader from "../components/PageHeader";

const TAG_OPTIONS = [
  { key: "popular", label: "⭐ Popular" },
  { key: "spicy", label: "🌶️ Spicy" },
  { key: "new", label: "✨ New" },
];
const TAG_LABEL = Object.fromEntries(TAG_OPTIONS.map((t) => [t.key, t.label]));

const money = (n) => `Rs ${Number(n || 0).toLocaleString("en-PK")}`;
const inputCls =
  "w-full rounded-xl border border-white/10 bg-night-800 px-3 py-2.5 text-sm text-white outline-none placeholder:text-slate-500 focus:border-gold-400";
const goldBtn =
  "rounded-xl bg-gradient-to-r from-gold-400 to-gold-500 px-4 py-2.5 text-sm font-bold text-night-950 disabled:opacity-60";
const ghostBtn = "rounded-xl bg-white/10 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/15";

function Modal({ title, onClose, children }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/70 sm:items-center sm:p-4" onClick={onClose}>
      <div
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-night-900 p-6 ring-1 ring-white/10 sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-lg font-bold text-white">{title}</h2>
          <button onClick={onClose} className="rounded-lg px-2 py-1 text-slate-400 hover:bg-white/10">
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function Thumb({ image, emoji, className = "" }) {
  return (
    <div className={`relative flex items-center justify-center overflow-hidden bg-white/5 text-4xl ${className}`}>
      {emoji || "🍽️"}
      {image && (
        <img
          src={image}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
          onError={(e) => (e.currentTarget.style.display = "none")}
        />
      )}
    </div>
  );
}

function ItemForm({ item, categories, defaultCategoryId, saving, error, onSave, onCancel }) {
  const [form, setForm] = useState({
    name: item?.name || "",
    price: item?.price ?? "",
    categoryId: item?.categoryId || defaultCategoryId || categories[0]?._id || "",
    description: item?.description || "",
    emoji: item?.emoji || "",
    image: item?.image || "",
    tags: item?.tags || [],
  });
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const toggleTag = (t) =>
    setForm({ ...form, tags: form.tags.includes(t) ? form.tags.filter((x) => x !== t) : [...form.tags, t] });

  const submit = (e) => {
    e.preventDefault();
    onSave({ ...form, price: Number(form.price), tags: form.tags.join(",") });
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="flex items-center gap-3 rounded-2xl bg-night-800 p-3">
        <Thumb image={form.image} emoji={form.emoji} className="h-16 w-16 shrink-0 rounded-xl" />
        <div className="min-w-0">
          <p className="truncate font-semibold text-white">{form.name || "Item name"}</p>
          <p className="text-sm text-gold-400">{money(form.price)}</p>
        </div>
      </div>

      <div>
        <label className="mb-1 block text-xs font-semibold text-slate-400">Name</label>
        <input value={form.name} onChange={set("name")} maxLength={80} required className={inputCls} placeholder="e.g. Doodh Patti Chai" />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-400">Price (Rs)</label>
          <input type="number" min="0" value={form.price} onChange={set("price")} required className={inputCls} />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-400">Category</label>
          <select value={form.categoryId} onChange={set("categoryId")} required className={inputCls}>
            {categories.map((c) => (
              <option key={c._id} value={c._id}>
                {c.icon} {c.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label className="mb-1 block text-xs font-semibold text-slate-400">Description</label>
        <textarea value={form.description} onChange={set("description")} maxLength={300} rows={2} className={inputCls} placeholder="Short, tasty description" />
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-400">Emoji</label>
          <input value={form.emoji} onChange={set("emoji")} maxLength={4} className={inputCls} placeholder="🍔" />
        </div>
        <div className="col-span-2">
          <label className="mb-1 block text-xs font-semibold text-slate-400">Photo (link ya /burger.jpg)</label>
          <input value={form.image} onChange={set("image")} className={inputCls} placeholder="/burger.jpg" />
        </div>
      </div>

      <div>
        <label className="mb-2 block text-xs font-semibold text-slate-400">Tags</label>
        <div className="flex flex-wrap gap-2">
          {TAG_OPTIONS.map((t) => (
            <button
              type="button"
              key={t.key}
              onClick={() => toggleTag(t.key)}
              className={`rounded-full px-3.5 py-1.5 text-sm font-medium ring-1 ${
                form.tags.includes(t.key)
                  ? "bg-gold-400 text-night-950 ring-gold-400"
                  : "bg-night-800 text-slate-300 ring-white/10"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {error && <p className="rounded-xl bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}

      <div className="flex gap-2 pt-1">
        <button type="submit" disabled={saving} className={`${goldBtn} flex-1`}>
          {saving ? "Saving..." : item ? "Save changes" : "Add item"}
        </button>
        <button type="button" onClick={onCancel} className={ghostBtn}>
          Cancel
        </button>
      </div>
    </form>
  );
}

function CategoryForm({ category, saving, error, onSave, onCancel }) {
  const [name, setName] = useState(category?.name || "");
  const [icon, setIcon] = useState(category?.icon || "");

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSave({ name, icon });
      }}
      className="space-y-4"
    >
      <div className="grid grid-cols-3 gap-3">
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-400">Icon</label>
          <input value={icon} onChange={(e) => setIcon(e.target.value)} maxLength={4} className={inputCls} placeholder="🍰" />
        </div>
        <div className="col-span-2">
          <label className="mb-1 block text-xs font-semibold text-slate-400">Name</label>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required className={inputCls} placeholder="e.g. Desserts" />
        </div>
      </div>
      {error && <p className="rounded-xl bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={saving} className={`${goldBtn} flex-1`}>
          {saving ? "Saving..." : category ? "Save changes" : "Add category"}
        </button>
        <button type="button" onClick={onCancel} className={ghostBtn}>
          Cancel
        </button>
      </div>
    </form>
  );
}

export default function Admin() {
  const navigate = useNavigate();
  const [categories, setCategories] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [activeCat, setActiveCat] = useState("all");
  const [query, setQuery] = useState("");
  const [modal, setModal] = useState(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const load = async () => {
    try {
      const { data } = await api.get("/admin/menu");
      setCategories(data);
      setError("");
      setLoaded(true);
    } catch (err) {
      if ([401, 403].includes(err.response?.status)) {
        localStorage.removeItem("auth");
        navigate("/login");
      } else {
        setError("Menu could not be loaded");
      }
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openModal = (m) => {
    setFormError("");
    setModal(m);
  };

  // Form ke andar ke kaam: ghalti form mein dikhe, kamyabi par modal band
  const submitModal = async (fn) => {
    setSaving(true);
    setFormError("");
    try {
      await fn();
      await load();
      setModal(null);
    } catch (err) {
      setFormError(err.response?.data?.message || "Something went wrong");
    } finally {
      setSaving(false);
    }
  };

  // Page ke kaam (switch, delete): ghalti page par dikhe
  const act = async (fn) => {
    setError("");
    try {
      await fn();
      await load();
    } catch (err) {
      setError(err.response?.data?.message || "Something went wrong");
    }
  };

  const totalItems = categories.reduce((n, c) => n + c.items.length, 0);
  const q = query.trim().toLowerCase();

  const sections = useMemo(
    () =>
      categories
        .filter((c) => activeCat === "all" || c._id === activeCat)
        .map((c) => ({
          ...c,
          items: q
            ? c.items.filter((i) => i.name.toLowerCase().includes(q) || (i.description || "").toLowerCase().includes(q))
            : c.items,
        }))
        .filter((c) => !q || c.items.length > 0),
    [categories, activeCat, q]
  );

  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader title="Menu" subtitle={`${totalItems} items in ${categories.length} categories`}>
        <button onClick={() => openModal({ type: "category" })} className={ghostBtn}>
          + Category
        </button>
        <button
          onClick={() => openModal({ type: "item", categoryId: activeCat === "all" ? "" : activeCat })}
          disabled={categories.length === 0}
          className={goldBtn}
        >
          + Add Item
        </button>
      </PageHeader>

      {error && <p className="mb-4 rounded-xl bg-red-500/10 p-3 text-sm text-red-300 ring-1 ring-red-400/30">{error}</p>}

      <div className="mb-5 space-y-3">
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="🔍  Search items..." className={`${inputCls} max-w-md`} />
        <div className="flex gap-2 overflow-x-auto pb-1">
          {[{ _id: "all", icon: "🍽️", name: "All" }, ...categories].map((c) => (
            <button
              key={c._id}
              onClick={() => setActiveCat(c._id)}
              className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold ${
                activeCat === c._id ? "bg-gold-400 text-night-950" : "bg-night-800 text-slate-300 ring-1 ring-white/10 hover:text-white"
              }`}
            >
              {c.icon} {c.name}
            </button>
          ))}
        </div>
      </div>

      {!loaded && !error && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-56 animate-pulse rounded-2xl bg-night-800" />
          ))}
        </div>
      )}

      {loaded && sections.length === 0 && (
        <div className="rounded-2xl border-2 border-dashed border-white/10 py-16 text-center text-slate-500">
          <p className="text-4xl">🤷</p>
          <p className="mt-2">{q ? "No item matches your search" : "No category yet. Add your first category."}</p>
        </div>
      )}

      <div className="space-y-8">
        {sections.map((cat) => (
          <section key={cat._id}>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-white">
                {cat.icon} {cat.name} <span className="text-sm font-normal text-slate-500">({cat.items.length})</span>
              </h2>
              {!q && (
                <div className="flex gap-2 text-sm">
                  <button onClick={() => openModal({ type: "item", categoryId: cat._id })} className="font-semibold text-gold-400 hover:underline">
                    + Add item
                  </button>
                  <button onClick={() => openModal({ type: "category", category: cat })} className="rounded-lg bg-white/10 px-2.5 py-1 hover:bg-white/15">
                    ✏️
                  </button>
                  <button
                    onClick={() =>
                      window.confirm(`Delete category "${cat.name}"? (Only works when it has no items)`) &&
                      act(() => api.delete(`/admin/categories/${cat._id}`))
                    }
                    className="rounded-lg bg-white/10 px-2.5 py-1 hover:bg-red-500/30"
                  >
                    🗑️
                  </button>
                </div>
              )}
            </div>

            {cat.items.length === 0 && <p className="rounded-xl bg-night-900 p-4 text-sm text-slate-500">No items in this category yet.</p>}

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {cat.items.map((item) => (
                <article key={item._id} className="overflow-hidden rounded-2xl bg-night-900 ring-1 ring-white/10">
                  <div className="relative">
                    <Thumb image={item.image} emoji={item.emoji} className={`h-36 w-full text-6xl ${item.isAvailable ? "" : "opacity-40 grayscale"}`} />
                    {!item.isAvailable && (
                      <span className="absolute left-3 top-3 rounded-full bg-red-500/90 px-3 py-1 text-xs font-bold text-white">Sold out</span>
                    )}
                  </div>

                  <div className="space-y-3 p-4">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-bold text-white">{item.name}</h3>
                        <p className="shrink-0 font-bold text-gold-400">{money(item.price)}</p>
                      </div>
                      {item.description && <p className="mt-1 line-clamp-2 text-sm text-slate-400">{item.description}</p>}
                      {item.tags?.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {item.tags.map((t) => (
                            <span key={t} className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] text-slate-300">
                              {TAG_LABEL[t] || t}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 border-t border-white/5 pt-3">
                      <button
                        role="switch"
                        aria-checked={item.isAvailable}
                        onClick={() => act(() => api.patch(`/admin/items/${item._id}`, { isAvailable: !item.isAvailable }))}
                        className="flex items-center gap-2 text-sm text-slate-300"
                      >
                        <span className={`relative h-6 w-11 rounded-full transition ${item.isAvailable ? "bg-emerald-500" : "bg-slate-600"}`}>
                          <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${item.isAvailable ? "left-[1.375rem]" : "left-0.5"}`} />
                        </span>
                        {item.isAvailable ? "Available" : "Sold out"}
                      </button>

                      <div className="flex gap-2">
                        <button onClick={() => openModal({ type: "item", item })} className="rounded-lg bg-white/10 px-3 py-1.5 text-sm hover:bg-white/15">
                          Edit
                        </button>
                        <button
                          onClick={() => window.confirm(`Delete "${item.name}"?`) && act(() => api.delete(`/admin/items/${item._id}`))}
                          className="rounded-lg bg-white/10 px-3 py-1.5 text-sm text-red-300 hover:bg-red-500/30"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>
        ))}
      </div>

      {modal?.type === "item" && (
        <Modal title={modal.item ? "Edit item" : "Add item"} onClose={() => setModal(null)}>
          <ItemForm
            item={modal.item}
            categories={categories}
            defaultCategoryId={modal.categoryId}
            saving={saving}
            error={formError}
            onCancel={() => setModal(null)}
            onSave={(data) =>
              submitModal(() => (modal.item ? api.patch(`/admin/items/${modal.item._id}`, data) : api.post("/admin/items", data)))
            }
          />
        </Modal>
      )}

      {modal?.type === "category" && (
        <Modal title={modal.category ? "Edit category" : "Add category"} onClose={() => setModal(null)}>
          <CategoryForm
            category={modal.category}
            saving={saving}
            error={formError}
            onCancel={() => setModal(null)}
            onSave={(data) =>
              submitModal(() =>
                modal.category ? api.patch(`/admin/categories/${modal.category._id}`, data) : api.post("/admin/categories", data)
              )
            }
          />
        </Modal>
      )}
    </div>
  );
}