import { useEffect, useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { io } from "socket.io-client";
import { api, API_URL, getAuth } from "../api";

const LINKS = [
  { to: "/admin", end: true, icon: "🏠", label: "Dashboard" },
  { to: "/admin/menu", icon: "🍽️", label: "Menu" },
  { to: "/admin/tables", icon: "🪑", label: "Tables / QR" },
  { to: "/admin/orders", icon: "🧾", label: "Orders", badge: true },
  { to: "/admin/sales", icon: "📈", label: "Sales" },
  { to: "/admin/settings", icon: "⚙️", label: "Settings" },
];

function Logo({ name }) {
  const [ok, setOk] = useState(true);
  return (
    <div className="flex flex-col items-center px-2 pb-6 pt-2 text-center">
      {ok ? (
        <img src="/logo.png" alt={name} className="h-16 w-auto max-w-[9rem] object-contain" onError={() => setOk(false)} />
      ) : (
        <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-gold-300 to-gold-500 text-3xl">☕</span>
      )}
      <p className="mt-3 text-xl font-extrabold tracking-tight text-gold-300">{name}</p>
      <p className="text-xs text-slate-400">Good Food • Good Mood</p>
    </div>
  );
}

export default function AdminLayout() {
  const navigate = useNavigate();
  const [auth, setAuth] = useState(getAuth());
  const [open, setOpen] = useState(false);
  const [isOpen, setIsOpen] = useState(null);
  const [toggling, setToggling] = useState(false);
  const [newOrders, setNewOrders] = useState(0);
  const [toast, setToast] = useState("");
  const allowed = auth?.user?.role === "admin";

  useEffect(() => {
    if (!allowed) navigate("/login", { replace: true });
  }, [allowed]);

  // Cafe khula/band ki halat aur settings ki tabdeeli
  useEffect(() => {
    if (!allowed) return;
    api.get("/admin/settings").then(({ data }) => setIsOpen(data.isOpen)).catch(() => {});
    const onUpdate = (e) => {
      setAuth(getAuth());
      if (typeof e.detail?.isOpen === "boolean") setIsOpen(e.detail.isOpen);
    };
    window.addEventListener("cafe-updated", onUpdate);
    return () => window.removeEventListener("cafe-updated", onUpdate);
  }, [allowed]);

  // Live orders: bell ki ginti aur popup
  useEffect(() => {
    if (!allowed) return;
    let stopped = false;
    const loadSummary = () =>
      api
        .get("/admin/summary")
        .then(({ data }) => !stopped && setNewOrders(data.newOrders))
        .catch(() => {});

    loadSummary();
    const socket = io(API_URL, { auth: { token: auth.token } });
    socket.on("connect", loadSummary);
    socket.on("order:new", (o) => {
      loadSummary();
      setToast(`🔔 New order #${o.orderNumber} · Table ${o.tableNumber}`);
    });
    socket.on("order:updated", loadSummary);

    return () => {
      stopped = true;
      socket.disconnect();
    };
  }, [allowed]);

  // Popup khud hat jaye
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 6000);
    return () => clearTimeout(t);
  }, [toast]);

  if (!allowed) return null;

  const logout = () => {
    localStorage.removeItem("auth");
    navigate("/login");
  };

  const toggleOpen = async () => {
    if (isOpen === null || toggling) return;
    if (isOpen && !window.confirm("Cafe band karna hai? Customers menu dekh saken ge lekin order nahi de saken ge.")) return;
    setToggling(true);
    try {
      const { data } = await api.patch("/admin/settings", { isOpen: !isOpen });
      setIsOpen(data.isOpen);
    } catch {
      /* ghalti par halat jaisi hai waisi rahe */
    } finally {
      setToggling(false);
    }
  };

  const linkClass = ({ isActive }) =>
    `flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold transition ${
      isActive
        ? "bg-gradient-to-r from-gold-400 to-gold-500 text-night-950 shadow-lg shadow-gold-500/20"
        : "text-slate-300 hover:bg-white/5 hover:text-white"
    }`;

  const sidebar = (
    <div className="flex h-full flex-col justify-between">
      <div>
        <Logo name={auth.restaurantName} />
        <nav className="space-y-1.5">
          {LINKS.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end} onClick={() => setOpen(false)} className={linkClass}>
              <span className="text-lg">{l.icon}</span>
              <span className="flex-1">{l.label}</span>
              {l.badge && newOrders > 0 && (
                <span className="min-w-6 rounded-full bg-red-500 px-1.5 py-0.5 text-center text-xs font-bold text-white">
                  {newOrders > 99 ? "99+" : newOrders}
                </span>
              )}
            </NavLink>
          ))}
        </nav>
      </div>

      <div className="space-y-1 border-t border-white/5 pt-4 text-sm text-slate-300">
        <button onClick={() => navigate("/kitchen")} className="flex w-full items-center gap-3 rounded-xl px-4 py-2.5 hover:bg-white/5">
          👨‍🍳 Kitchen panel
        </button>
        <a href={`/menu/${auth.slug}/table/1`} target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-xl px-4 py-2.5 hover:bg-white/5">
          👀 Customer menu
        </a>
        <button onClick={logout} className="flex w-full items-center gap-3 rounded-xl px-4 py-2.5 hover:bg-white/5">
          🚪 Logout
        </button>
      </div>
    </div>
  );

  const today = new Date().toLocaleDateString("en-PK", { weekday: "long", day: "numeric", month: "long" });

  return (
    <div className="min-h-screen bg-night-950 text-slate-200 md:flex">
      <aside className="hidden w-64 shrink-0 overflow-y-auto border-r border-white/5 bg-night-900 p-4 md:sticky md:top-0 md:block md:h-screen print:hidden">
        {sidebar}
      </aside>

      {open && (
        <div className="fixed inset-0 z-30 md:hidden print:hidden">
          <div className="absolute inset-0 bg-black/60" onClick={() => setOpen(false)} />
          <aside className="absolute left-0 top-0 h-full w-72 overflow-y-auto border-r border-white/5 bg-night-900 p-4">{sidebar}</aside>
        </div>
      )}

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-white/5 bg-night-950/90 px-4 py-3 backdrop-blur md:px-8 print:hidden">
          <div className="flex items-center gap-3">
            <button onClick={() => setOpen(true)} className="rounded-lg bg-white/10 px-3 py-1.5 text-sm md:hidden">☰</button>
            <p className="hidden text-sm text-slate-400 sm:block">{today}</p>
          </div>

          <div className="flex items-center gap-3">
            {isOpen !== null && (
              <button
                onClick={toggleOpen}
                disabled={toggling}
                title="Click karke cafe khol ya band karen"
                className={`flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-semibold ring-1 disabled:opacity-60 ${
                  isOpen ? "bg-emerald-500/15 text-emerald-300 ring-emerald-400/30" : "bg-red-500/15 text-red-300 ring-red-400/30"
                }`}
              >
                <span className={`h-2 w-2 rounded-full ${isOpen ? "bg-emerald-400" : "bg-red-400"}`} />
                <span className="hidden sm:inline">{isOpen ? "Restaurant Open" : "Restaurant Closed"}</span>
                <span className="sm:hidden">{isOpen ? "Open" : "Closed"}</span>
              </button>
            )}

            <button
              onClick={() => navigate("/admin/orders")}
              title={newOrders > 0 ? `${newOrders} naye orders` : "Koi naya order nahi"}
              className="relative flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-lg hover:bg-white/15"
            >
              🔔
              {newOrders > 0 && (
                <span className="absolute -right-1 -top-1 min-w-5 rounded-full bg-red-500 px-1 text-center text-[11px] font-bold leading-5 text-white">
                  {newOrders > 99 ? "99+" : newOrders}
                </span>
              )}
            </button>

            <div className="hidden text-right text-sm leading-tight sm:block">
              <p className="font-semibold text-white">{auth.user?.name || "Admin"}</p>
              <p className="text-xs text-slate-400">Admin</p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-gold-300 to-gold-500 font-extrabold text-night-950">
              {(auth.user?.name || "A").charAt(0).toUpperCase()}
            </span>
          </div>
        </header>

        <main className="p-4 md:p-8">
          <Outlet />
        </main>
      </div>

      {toast && (
        <button
          onClick={() => {
            setToast("");
            navigate("/admin/orders");
          }}
          className="fixed bottom-5 right-5 z-40 max-w-xs rounded-2xl bg-gradient-to-r from-gold-400 to-gold-500 px-5 py-3 text-left text-sm font-bold text-night-950 shadow-2xl print:hidden"
        >
          {toast}
          <span className="block text-xs font-medium opacity-80">Dekhne ke liye click karen</span>
        </button>
      )}
    </div>
  );
}