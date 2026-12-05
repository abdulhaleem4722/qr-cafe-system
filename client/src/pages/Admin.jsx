import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, getAuth } from "../api";

function ItemForm({ initial, onSave, onCancel }) {
  const [form, setForm] = useState({
    name: initial.name || "",
    price: initial.price ?? "",
    description: initial.description || "",
  });
  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });
  const submit = (e) => {
    e.preventDefault();
    onSave({ ...form, price: Number(form.price) });
  };
  const input =
    "w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-amber-500";

  return (
    <form onSubmit={submit} className="space-y-2 rounded-lg bg-amber-50 p-3">
      <input
        name="name"
        value={form.name}
        onChange={change}
        placeholder="Item ka naam"
        className={input}
        required
      />
      <input
        name="price"
        type="number"
        min="0"
        value={form.price}
        onChange={change}
        placeholder="Price"
        className={input}
        required
      />
      <input
        name="description"
        value={form.description}
        onChange={change}
        placeholder="Tafseel (optional)"
        className={input}
      />
      <div className="flex gap-2">
        <button
          type="submit"
          className="rounded-lg bg-green-600 px-4 py-1.5 text-sm font-medium text-white"
        >
          Save
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg border px-4 py-1.5 text-sm"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}

export default function Admin() {
  const navigate = useNavigate();
  const auth = getAuth();
  const [categories, setCategories] = useState([]);
  const [error, setError] = useState("");
  const [newCategory, setNewCategory] = useState("");
  const [formFor, setFormFor] = useState(null);

  const logout = () => {
    localStorage.removeItem("auth");
    navigate("/login");
  };

  const load = async () => {
    try {
      const { data } = await api.get("/admin/menu");
      setCategories(data);
    } catch (err) {
      if ([401, 403].includes(err.response?.status)) logout();
      else setError("Menu load nahi hua");
    }
  };

  useEffect(() => {
    if (!auth || auth.user.role !== "admin") {
      navigate("/login");
      return;
    }
    load();
  }, []);

  const run = async (fn) => {
    setError("");
    try {
      await fn();
      await load();
    } catch (err) {
      setError(err.response?.data?.message || "Kuch ghalat ho gaya");
    }
  };

  const addCategory = (e) => {
    e.preventDefault();
    if (!newCategory.trim()) return;
    run(async () => {
      await api.post("/admin/categories", { name: newCategory });
      setNewCategory("");
    });
  };

  const deleteCategory = (cat) => {
    if (window.confirm(`"${cat.name}" category hata den?`)) {
      run(() => api.delete(`/admin/categories/${cat._id}`));
    }
  };

  const saveItem = (data, item, categoryId) =>
    run(async () => {
      if (item) await api.patch(`/admin/items/${item._id}`, data);
      else await api.post("/admin/items", { ...data, categoryId });
      setFormFor(null);
    });

  const toggleItem = (item) =>
    run(() =>
      api.patch(`/admin/items/${item._id}`, { isAvailable: !item.isAvailable }),
    );

  const deleteItem = (item) => {
    if (window.confirm(`"${item.name}" hata den?`)) {
      run(() => api.delete(`/admin/items/${item._id}`));
    }
  };

  if (!auth) return null;

  return (
    <div className="min-h-screen bg-gray-100">
      <header className="flex items-center justify-between bg-amber-600 px-6 py-3 text-white">
        <div>
          <h1 className="text-xl font-bold">Admin Panel</h1>
          <p className="text-sm opacity-90">{auth.restaurantName}</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => navigate("/admin/tables")}
            className="rounded-lg bg-white/20 px-3 py-1 text-sm hover:bg-white/30"
          >
            Tables / QR
          </button>
          <button
            onClick={() => navigate("/admin/sales")}
            className="rounded-lg bg-white/20 px-3 py-1 text-sm hover:bg-white/30"
          >
            Sales
          </button>
          <button
            onClick={() => navigate("/kitchen")}
            className="rounded-lg bg-white/20 px-3 py-1 text-sm hover:bg-white/30"
          >
            Kitchen
          </button>
          <button
            onClick={logout}
            className="rounded-lg bg-white/20 px-3 py-1 text-sm hover:bg-white/30"
          >
            Logout
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-4 p-4">
        {error && (
          <p className="rounded-lg bg-red-50 p-3 text-sm text-red-600">
            {error}
          </p>
        )}

        <form onSubmit={addCategory} className="flex gap-2">
          <input
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value)}
            placeholder="Nayi category (jaise: Desserts)"
            className="flex-1 rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-amber-500"
          />
          <button className="rounded-lg bg-amber-600 px-4 py-2 font-medium text-white hover:bg-amber-700">
            Add
          </button>
        </form>

        {categories.map((cat) => (
          <section key={cat._id} className="rounded-xl bg-white p-4 shadow">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-semibold">{cat.name}</h2>
              <button
                onClick={() => deleteCategory(cat)}
                className="text-sm text-red-600 hover:underline"
              >
                Category hatayen
              </button>
            </div>

            <div className="space-y-2">
              {cat.items.map((item) =>
                formFor === item._id ? (
                  <ItemForm
                    key={item._id}
                    initial={item}
                    onSave={(data) => saveItem(data, item)}
                    onCancel={() => setFormFor(null)}
                  />
                ) : (
                  <div
                    key={item._id}
                    className="flex items-center justify-between gap-2 border-b pb-2 last:border-0"
                  >
                    <div className={item.isAvailable ? "" : "opacity-50"}>
                      <p className="font-medium">{item.name}</p>
                      <p className="text-sm text-gray-500">Rs {item.price}</p>
                    </div>
                    <div className="flex flex-wrap justify-end gap-2 text-sm">
                      <button
                        onClick={() => toggleItem(item)}
                        className={`rounded-lg px-3 py-1 ${
                          item.isAvailable
                            ? "bg-green-100 text-green-700"
                            : "bg-gray-200 text-gray-600"
                        }`}
                      >
                        {item.isAvailable ? "Available" : "Khatam"}
                      </button>
                      <button
                        onClick={() => setFormFor(item._id)}
                        className="rounded-lg border px-3 py-1"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => deleteItem(item)}
                        className="rounded-lg border border-red-300 px-3 py-1 text-red-600"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ),
              )}
            </div>

            <div className="mt-3">
              {formFor === `new-${cat._id}` ? (
                <ItemForm
                  initial={{}}
                  onSave={(data) => saveItem(data, null, cat._id)}
                  onCancel={() => setFormFor(null)}
                />
              ) : (
                <button
                  onClick={() => setFormFor(`new-${cat._id}`)}
                  className="text-sm font-medium text-amber-700 hover:underline"
                >
                  + Naya item
                </button>
              )}
            </div>
          </section>
        ))}
      </main>
    </div>
  );
}
