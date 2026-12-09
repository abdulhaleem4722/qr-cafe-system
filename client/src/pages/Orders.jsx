import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, getAuth } from "../api";
import PageHeader from "../components/PageHeader";

const TABS = [
  { key: "", label: "All" },
  { key: "active", label: "Active" },
  { key: "new", label: "New" },
  { key: "preparing", label: "Preparing" },
  { key: "ready", label: "Ready" },
  { key: "served", label: "Served" },
  { key: "cancelled", label: "Cancelled" },
];

const STATUS = {
  new: { label: "New", cls: "bg-sky-500/15 text-sky-300 ring-sky-400/30", next: "preparing", nextLabel: "Start preparing" },
  preparing: { label: "Preparing", cls: "bg-amber-500/15 text-amber-300 ring-amber-400/30", next: "ready", nextLabel: "Mark ready" },
  ready: { label: "Ready", cls: "bg-emerald-500/15 text-emerald-300 ring-emerald-400/30", next: "served", nextLabel: "Mark served" },
  served: { label: "Served", cls: "bg-violet-500/15 text-violet-300 ring-violet-400/30" },
  cancelled: { label: "Cancelled", cls: "bg-slate-500/15 text-slate-400 ring-slate-400/30" },
};

const money = (n) => `Rs ${Number(n || 0).toLocaleString("en-PK")}`;
const goldBtn = "rounded-xl bg-gradient-to-r from-gold-400 to-gold-500 px-4 py-2 text-sm font-bold text-night-950 disabled:opacity-60";
const ghostBtn = "rounded-xl bg-white/10 px-4 py-2 text-sm font-semibold text-white hover:bg-white/15 disabled:opacity-40";

export default function Orders() {
  const navigate = useNavigate();
  const auth = getAuth();
  const [status, setStatus] = useState("active");
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [openId, setOpenId] = useState(null);
  const [busyId, setBusyId] = useState(null);

  // Search ko thora ruk kar chalao
  useEffect(() => {
    const t = setTimeout(() => {
      setQ(search.trim());
      setPage(1);
    }, 400);
    return () => clearTimeout(t);
  }, [search]);

  const load = async () => {
    try {
      const { data } = await api.get("/admin/orders", { params: { status, q, page } });
      setData(data);
      setError("");
    } catch (err) {
      if ([401, 403].includes(err.response?.status)) {
        localStorage.removeItem("auth");
        navigate("/login");
      } else {
        setError("Orders could not be loaded");
      }
    }
  };

  useEffect(() => {
    load();
    const timer = setInterval(load, 15000);
    return () => clearInterval(timer);
  }, [status, q, page]);

  const change = async (order, next) => {
    if (next === "cancelled" && !window.confirm(`Cancel order #${order.orderNumber}?`)) return;
    setBusyId(order._id);
    setError("");
    try {
      await api.patch(`/orders/${auth.slug}/${order._id}/status`, { status: next });
      await load();
    } catch (err) {
      setError(err.response?.data?.message || "Status could not be changed");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title="Orders" subtitle={data ? `${data.total} orders found` : "Loading..."}>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="🔍 Order or table no."
          inputMode="numeric"
          className="w-44 rounded-xl border border-white/10 bg-night-800 px-3 py-2 text-sm text-white outline-none placeholder:text-slate-500 focus:border-gold-400"
        />
      </PageHeader>

      <div className="mb-5 flex gap-2 overflow-x-auto pb-1">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => {
              setStatus(t.key);
              setPage(1);
            }}
            className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold ${
              status === t.key ? "bg-gold-400 text-night-950" : "bg-night-800 text-slate-300 ring-1 ring-white/10 hover:text-white"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && <p className="mb-4 rounded-xl bg-red-500/10 p-3 text-sm text-red-300 ring-1 ring-red-400/30">{error}</p>}

      {!data && !error && (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-20 animate-pulse rounded-2xl bg-night-800" />
          ))}
        </div>
      )}

      {data && data.orders.length === 0 && (
        <div className="rounded-2xl border-2 border-dashed border-white/10 py-16 text-center text-slate-500">
          <p className="text-4xl">🧾</p>
          <p className="mt-2">No orders found</p>
        </div>
      )}

      <div className="space-y-3">
        {data?.orders.map((o) => {
          const s = STATUS[o.status] || STATUS.served;
          const expanded = openId === o._id;
          const count = o.items.reduce((n, i) => n + i.quantity, 0);
          const active = ["new", "preparing", "ready"].includes(o.status);
          return (
            <article key={o._id} className="rounded-2xl bg-night-900 ring-1 ring-white/10">
              <button onClick={() => setOpenId(expanded ? null : o._id)} className="flex w-full flex-wrap items-center justify-between gap-3 p-4 text-left">
                <div className="flex items-center gap-3">
                  <span className="text-lg font-extrabold text-white">#{o.orderNumber}</span>
                  <span className="rounded-lg bg-white/10 px-2.5 py-1 text-sm font-semibold">Table {o.tableNumber}</span>
                  <span className="text-sm text-slate-400">{count} items</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-sm text-slate-400">
                    {new Date(o.createdAt).toLocaleString("en-PK", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}
                  </span>
                  <span className="font-bold text-white">{money(o.total)}</span>
                  <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${s.cls}`}>{s.label}</span>
                </div>
              </button>

              {expanded && (
                <div className="space-y-3 border-t border-white/5 p-4">
                  <ul className="space-y-1 text-sm">
                    {o.items.map((i, idx) => (
                      <li key={idx} className="flex justify-between gap-2">
                        <span>
                          <b className="text-white">{i.quantity}×</b> {i.name}
                        </span>
                        <span className="text-slate-400">{money(i.quantity * i.price)}</span>
                      </li>
                    ))}
                  </ul>
                  {o.note && <p className="rounded-xl bg-yellow-500/10 p-2.5 text-sm text-yellow-200">📝 {o.note}</p>}
                  {o.status === "cancelled" && (
                    <p className="text-sm text-slate-400">Cancelled by {o.cancelledBy === "customer" ? "the customer" : "staff"}</p>
                  )}

                  {active && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {s.next && (
                        <button onClick={() => change(o, s.next)} disabled={busyId === o._id} className={goldBtn}>
                          {s.nextLabel}
                        </button>
                      )}
                      <button onClick={() => change(o, "cancelled")} disabled={busyId === o._id} className={`${ghostBtn} text-red-300`}>
                        Cancel order
                      </button>
                    </div>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>

      {data && data.pages > 1 && (
        <div className="mt-6 flex items-center justify-center gap-3">
          <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1} className={ghostBtn}>
            ← Previous
          </button>
          <span className="text-sm text-slate-400">
            Page {data.page} of {data.pages}
          </span>
          <button onClick={() => setPage((p) => Math.min(data.pages, p + 1))} disabled={page >= data.pages} className={ghostBtn}>
            Next →
          </button>
        </div>
      )}
    </div>
  );
}