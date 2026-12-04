import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { io } from "socket.io-client";
import { api, API_URL, getAuth } from "../api";

const COLUMNS = [
  { status: "new", title: "Naye orders", next: "preparing", nextLabel: "Banana shuru karen" },
  { status: "preparing", title: "Ban rahe hain", next: "ready", nextLabel: "Tayyar hai" },
  { status: "ready", title: "Tayyar", next: "served", nextLabel: "Serve ho gaya" },
];
const ACTIVE = COLUMNS.map((c) => c.status);

export default function Kitchen() {
  const navigate = useNavigate();
  const auth = getAuth();
  const [orders, setOrders] = useState([]);
  const [error, setError] = useState("");

  const logout = () => {
    localStorage.removeItem("auth");
    navigate("/login");
  };

  const applyUpdate = (order) =>
    setOrders((prev) => {
      if (!ACTIVE.includes(order.status)) return prev.filter((o) => o._id !== order._id);
      const exists = prev.some((o) => o._id === order._id);
      return exists ? prev.map((o) => (o._id === order._id ? order : o)) : [order, ...prev];
    });

  useEffect(() => {
    if (!auth) {
      navigate("/login");
      return;
    }

    api
      .get(`/orders/${auth.slug}`)
      .then(({ data }) => setOrders(data.filter((o) => ACTIVE.includes(o.status))))
      .catch((err) => {
        if (err.response?.status === 401) logout();
        else setError("Orders load nahi huay");
      });

    const socket = io(API_URL, { auth: { token: auth.token } });
    socket.on("order:new", applyUpdate);
    socket.on("order:updated", applyUpdate);

    return () => socket.disconnect();
  }, []);

  const changeStatus = async (id, status) => {
    setError("");
    try {
      const { data } = await api.patch(`/orders/${auth.slug}/${id}/status`, { status });
      applyUpdate(data);
    } catch {
      setError("Status badalne mein masla aaya");
    }
  };

  if (!auth) return null;

  return (
    <div className="min-h-screen bg-gray-100">
      <header className="flex items-center justify-between bg-amber-600 px-6 py-3 text-white">
        <div>
          <h1 className="text-xl font-bold">Kitchen Panel</h1>
          <p className="text-sm opacity-90">{auth.restaurantName}</p>
        </div>
        <button onClick={logout} className="rounded-lg bg-white/20 px-3 py-1 text-sm hover:bg-white/30">
          Logout
        </button>
      </header>

      {error && <p className="px-6 pt-3 text-sm text-red-600">{error}</p>}

      <main className="grid gap-4 p-4 md:grid-cols-3">
        {COLUMNS.map((col) => {
          const list = orders
            .filter((o) => o.status === col.status)
            .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));

          return (
            <section key={col.status}>
              <h2 className="mb-2 font-semibold text-gray-700">
                {col.title} ({list.length})
              </h2>

              <div className="space-y-3">
                {list.length === 0 && <p className="text-sm text-gray-400">Koi order nahi</p>}

                {list.map((order) => (
                  <div key={order._id} className="rounded-xl bg-white p-4 shadow">
                    <div className="flex items-center justify-between">
                      <span className="font-bold">Order #{order.orderNumber}</span>
                      <span className="rounded bg-amber-100 px-2 py-0.5 text-sm font-medium text-amber-800">
                        Table {order.tableNumber}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500">
                      {new Date(order.createdAt).toLocaleTimeString("en-PK", { hour: "2-digit", minute: "2-digit" })}
                    </p>

                    <ul className="my-2 text-sm">
                      {order.items.map((item, i) => (
                        <li key={i}>
                          {item.quantity} × {item.name}
                        </li>
                      ))}
                    </ul>

                    {order.note && <p className="mb-2 text-sm italic text-gray-600">Note: {order.note}</p>}
                    <p className="mb-3 text-sm font-medium">Total: Rs {order.total}</p>

                    <div className="flex gap-2">
                      <button
                        onClick={() => changeStatus(order._id, col.next)}
                        className="flex-1 rounded-lg bg-green-600 py-2 text-sm font-medium text-white hover:bg-green-700"
                      >
                        {col.nextLabel}
                      </button>
                      {col.status === "new" && (
                        <button
                          onClick={() => changeStatus(order._id, "cancelled")}
                          className="rounded-lg border border-red-300 px-3 py-2 text-sm text-red-600 hover:bg-red-50"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          );
        })}
      </main>
    </div>
  );
}