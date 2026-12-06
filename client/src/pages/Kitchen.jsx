import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { io } from "socket.io-client";
import { api, API_URL, getAuth } from "../api";

const COLUMNS = [
  { status: "new", title: "Naye orders", icon: "🔔", next: "preparing", nextLabel: "Banana shuru karen", bar: "bg-red-500" },
  { status: "preparing", title: "Ban rahe hain", icon: "👨‍🍳", next: "ready", nextLabel: "Tayyar hai", bar: "bg-amber-500" },
  { status: "ready", title: "Tayyar", icon: "✅", next: "served", nextLabel: "Serve ho gaya", bar: "bg-emerald-500" },
];
const ACTIVE = COLUMNS.map((c) => c.status);

// Do surron wali "ting-tong" awaaz
const playBeep = (ctx) => {
  const t0 = ctx.currentTime;
  [880, 1175].forEach((freq, i) => {
    const start = t0 + i * 0.22;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.4, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.2);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.22);
  });
};

const minutesAgo = (date, now) => Math.max(0, Math.floor((now - new Date(date).getTime()) / 60000));

const ageLabel = (mins) => (mins < 1 ? "Abhi abhi" : mins < 60 ? `${mins} min pehle` : `${Math.floor(mins / 60)} ghante pehle`);

const ageClass = (mins, status) => {
  if (status === "ready") return "bg-stone-100 text-stone-600";
  if (mins >= 10) return "bg-red-100 text-red-700";
  if (mins >= 5) return "bg-amber-100 text-amber-700";
  return "bg-stone-100 text-stone-600";
};

export default function Kitchen() {
  const navigate = useNavigate();
  const auth = getAuth();
  const [orders, setOrders] = useState([]);
  const [error, setError] = useState("");
  const [connected, setConnected] = useState(false);
  const [soundOn, setSoundOn] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [loaded, setLoaded] = useState(false);
  const [notice, setNotice] = useState("");
  const audioRef = useRef(null);
  const soundRef = useRef(false);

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

  const loadOrders = async () => {
    try {
      const { data } = await api.get(`/orders/${auth.slug}`, { params: { active: 1 } });
      setOrders(data.filter((o) => ACTIVE.includes(o.status)));
      setError("");
      setLoaded(true);
    } catch (err) {
      if ([401, 403].includes(err.response?.status)) logout();
      else setError("Orders load nahi huay, dobara koshish ho rahi hai...");
    }
  };

  useEffect(() => {
    if (!auth) {
      navigate("/login");
      return;
    }

    loadOrders();

    const socket = io(API_URL, { auth: { token: auth.token } });
    socket.on("connect", () => {
      setConnected(true);
      loadOrders(); // internet wapas aaye to jo orders miss huay wo bhi aa jayen
    });
    socket.on("disconnect", () => setConnected(false));
    socket.on("connect_error", (err) => {
      setConnected(false);
      if (err.message === "Login zaroori hai") logout();
    });
    socket.on("order:new", (order) => {
      applyUpdate(order);
      if (soundRef.current && audioRef.current) playBeep(audioRef.current);
    });
   socket.on("order:updated", (order) => {
  applyUpdate(order);
  if (order.status === "cancelled" && order.cancelledBy === "customer") {
    setNotice(`⚠️ Table ${order.tableNumber}: Order #${order.orderNumber} customer ne cancel kar diya`);
    if (soundRef.current && audioRef.current) playBeep(audioRef.current);
    setTimeout(() => setNotice(""), 10000);
  }
});

    const timer = setInterval(() => setNow(Date.now()), 30000);

    return () => {
      socket.disconnect();
      clearInterval(timer);
    };
  }, []);

  const newCount = orders.filter((o) => o.status === "new").length;

  useEffect(() => {
    document.title = newCount > 0 ? `(${newCount}) Kitchen - ${auth?.restaurantName || ""}` : "Kitchen";
    return () => {
      document.title = "QR Cafe";
    };
  }, [newCount]);

  const toggleSound = async () => {
    if (soundOn) {
      soundRef.current = false;
      setSoundOn(false);
      return;
    }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) {
      setError("Is browser mein awaaz nahi chal sakti");
      return;
    }
    if (!audioRef.current) audioRef.current = new Ctx();
    await audioRef.current.resume();
    playBeep(audioRef.current);
    soundRef.current = true;
    setSoundOn(true);
  };

  const changeStatus = async (order, status) => {
    if (status === "cancelled" && !window.confirm(`Order #${order.orderNumber} cancel karna hai?`)) return;
    setError("");
    try {
      const { data } = await api.patch(`/orders/${auth.slug}/${order._id}/status`, { status });
      applyUpdate(data);
    } catch {
      setError("Status badalne mein masla aaya, dobara koshish karen");
    }
  };

  if (!auth) return null;

  return (
    <div className="min-h-screen bg-stone-100">
      <header className="sticky top-0 z-10 bg-stone-900 px-4 py-3 text-white shadow">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold">👨‍🍳 Kitchen</h1>
            <p className="text-sm text-stone-300">{auth.restaurantName}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span
              className={`rounded-full px-3 py-1.5 font-medium ${
                connected ? "bg-emerald-500/20 text-emerald-300" : "bg-red-500/20 text-red-300"
              }`}
            >
              {connected ? "🟢 Live" : "🔴 Disconnected"}
            </span>
            <button
              onClick={toggleSound}
              className={`rounded-full px-3 py-1.5 font-medium ${
                soundOn ? "bg-amber-400 text-stone-900" : "bg-white/15 hover:bg-white/25"
              }`}
            >
              {soundOn ? "🔔 Awaaz on" : "🔕 Awaaz band"}
            </button>
            {auth.user?.role === "admin" && (
              <button onClick={() => navigate("/admin")} className="rounded-full bg-white/15 px-3 py-1.5 hover:bg-white/25">
                Admin
              </button>
            )}
            <button onClick={logout} className="rounded-full bg-white/15 px-3 py-1.5 hover:bg-white/25">
              Logout
            </button>
          </div>
        </div>
      </header>

      {!soundOn && (
        <button
          onClick={toggleSound}
          className="block w-full bg-amber-100 px-4 py-2 text-center text-sm font-medium text-amber-900"
        >
          🔕 Naye order par awaaz ke liye yahan dabayen (browser pehle ek click maangta hai)
        </button>
      )}
{notice && (
  <p className="bg-orange-100 px-4 py-2.5 text-center text-sm font-semibold text-orange-900">{notice}</p>
)}
      {error && <p className="bg-red-50 px-4 py-2 text-center text-sm text-red-700">{error}</p>}

      <main className="mx-auto grid max-w-7xl gap-4 p-4 md:grid-cols-3">
        {COLUMNS.map((col) => {
          const list = orders
            .filter((o) => o.status === col.status)
            .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));

          return (
            <section key={col.status}>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-lg font-bold text-stone-800">
                  <span className={`h-3 w-3 rounded-full ${col.bar}`} />
                  {col.icon} {col.title}
                </h2>
                <span className="rounded-full bg-stone-800 px-3 py-0.5 text-sm font-bold text-white">{list.length}</span>
              </div>

              <div className="space-y-3">
                {!loaded && <div className="h-24 animate-pulse rounded-2xl bg-stone-200" />}
                {loaded && list.length === 0 && (
                  <p className="rounded-2xl border-2 border-dashed border-stone-300 py-8 text-center text-sm text-stone-400">
                    Koi order nahi
                  </p>
                )}

                {list.map((order) => {
                  const mins = minutesAgo(order.createdAt, now);
                  const itemCount = order.items.reduce((n, i) => n + i.quantity, 0);
                  return (
                    <article
                      key={order._id}
                      className={`overflow-hidden rounded-2xl bg-white shadow ${
                        col.status === "new" ? "ring-2 ring-red-300" : ""
                      }`}
                    >
                      <div className={`h-1.5 ${col.bar}`} />
                      <div className="p-4">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-3xl font-extrabold leading-none text-stone-900">Table {order.tableNumber}</p>
                            <p className="mt-1 text-sm text-stone-500">
                              Order #{order.orderNumber} · {itemCount} items
                            </p>
                          </div>
                          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${ageClass(mins, col.status)}`}>
                            ⏱ {ageLabel(mins)}
                          </span>
                        </div>

                        <ul className="my-3 space-y-1 border-y border-stone-100 py-3 text-base">
                          {order.items.map((item, i) => (
                            <li key={i} className="flex gap-2">
                              <span className="min-w-8 font-bold text-stone-900">{item.quantity}×</span>
                              <span className="text-stone-800">{item.name}</span>
                            </li>
                          ))}
                        </ul>

                        {order.note && (
                          <p className="mb-3 rounded-lg bg-yellow-50 p-2 text-sm font-medium text-yellow-900">
                            📝 {order.note}
                          </p>
                        )}

                        <div className="flex gap-2">
                          <button
                            onClick={() => changeStatus(order, col.next)}
                            className="flex-1 rounded-xl bg-emerald-600 py-3.5 text-base font-bold text-white active:scale-[0.98] hover:bg-emerald-700"
                          >
                            {col.nextLabel}
                          </button>
                          {col.status === "new" && (
                            <button
                              onClick={() => changeStatus(order, "cancelled")}
                              className="rounded-xl border-2 border-red-200 px-4 py-3.5 text-sm font-semibold text-red-600 hover:bg-red-50"
                            >
                              Cancel
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          );
        })}
      </main>
    </div>
  );
}