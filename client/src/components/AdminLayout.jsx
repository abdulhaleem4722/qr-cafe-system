import { useEffect, useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { getAuth } from "../api";

const LINKS = [
  { to: "/admin", end: true, icon: "🏠", label: "Dashboard" },
  { to: "/admin/menu", icon: "🍽️", label: "Menu" },
  { to: "/admin/tables", icon: "🪑", label: "Tables / QR" },
  { to: "/admin/sales", icon: "📈", label: "Sales" },
];

function Logo({ name }) {
  const [ok, setOk] = useState(true);
  return (
    <div className="flex flex-col items-center px-2 pb-6 pt-2 text-center">
      {ok ? (
        <img src="/logo.png" alt={name} className="h-16 w-auto max-w-[9rem] object-contain" onError={() => setOk(false)} />
      ) : (
        <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-gold-300 to-gold-500 text-3xl">
          ☕
        </span>
      )}
      <p className="mt-3 text-xl font-extrabold tracking-tight text-gold-300">{name}</p>
      <p className="text-xs text-slate-400">Good Food • Good Mood</p>
    </div>
  );
}

export default function AdminLayout() {
  const navigate = useNavigate();
  const auth = getAuth();
  const allowed = auth?.user?.role === "admin";
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!allowed) navigate("/login", { replace: true });
  }, [allowed]);

  if (!allowed) return null;

  const logout = () => {
    localStorage.removeItem("auth");
    navigate("/login");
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
              {l.label}
            </NavLink>
          ))}
        </nav>
      </div>

      <div className="space-y-1 border-t border-white/5 pt-4 text-sm text-slate-300">
        <button onClick={() => navigate("/kitchen")} className="flex w-full items-center gap-3 rounded-xl px-4 py-2.5 hover:bg-white/5">
          👨‍🍳 Kitchen panel
        </button>
        <a
          href={`/menu/${auth.slug}/table/1`}
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-3 rounded-xl px-4 py-2.5 hover:bg-white/5"
        >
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
      <aside className="hidden w-64 shrink-0 border-r border-white/5 bg-night-900 p-4 md:sticky md:top-0 md:block md:h-screen print:hidden">
        {sidebar}
      </aside>

      {open && (
        <div className="fixed inset-0 z-30 md:hidden print:hidden">
          <div className="absolute inset-0 bg-black/60" onClick={() => setOpen(false)} />
          <aside className="absolute left-0 top-0 h-full w-72 overflow-y-auto border-r border-white/5 bg-night-900 p-4">
            {sidebar}
          </aside>
        </div>
      )}

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-white/5 bg-night-950/90 px-4 py-3 backdrop-blur md:px-8 print:hidden">
          <div className="flex items-center gap-3">
            <button onClick={() => setOpen(true)} className="rounded-lg bg-white/10 px-3 py-1.5 text-sm md:hidden">
              ☰
            </button>
            <p className="hidden text-sm text-slate-400 sm:block">{today}</p>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right text-sm leading-tight">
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
    </div>
  );
}