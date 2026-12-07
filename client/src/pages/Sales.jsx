import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api } from "../api";
import PageHeader from "../components/PageHeader";

const RANGES = [
  { key: "today", label: "Today" },
  { key: "week", label: "7 Days" },
  { key: "month", label: "30 Days" },
];

const STATUS = {
  new: { label: "New", cls: "bg-sky-500/15 text-sky-300 ring-sky-400/30" },
  preparing: { label: "Preparing", cls: "bg-amber-500/15 text-amber-300 ring-amber-400/30" },
  ready: { label: "Ready", cls: "bg-emerald-500/15 text-emerald-300 ring-emerald-400/30" },
  served: { label: "Served", cls: "bg-violet-500/15 text-violet-300 ring-violet-400/30" },
  cancelled: { label: "Cancelled", cls: "bg-slate-500/15 text-slate-400 ring-slate-400/30" },
};

const money = (n) => `Rs ${Number(n || 0).toLocaleString("en-PK")}`;

const Panel = ({ children, className = "" }) => (
  <section className={`rounded-2xl bg-night-900 p-5 ring-1 ring-white/10 ${className}`}>{children}</section>
);

function Card({ icon, title, value, tone }) {
  return (
    <div className={`rounded-2xl bg-gradient-to-br ${tone} to-night-800 p-5 ring-1 ring-white/10`}>
      <p className="text-sm text-slate-300">
        {icon} {title}
      </p>
      <p className="mt-2 truncate text-2xl font-extrabold text-white">{value}</p>
    </div>
  );
}

function BarTip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  return (
    <div className="rounded-xl border border-white/10 bg-night-800 px-3 py-2 text-xs shadow-xl">
      <p className="mb-1 font-semibold text-white">{row.date}</p>
      <p className="text-gold-300">Revenue: {money(row.revenue)}</p>
      <p className="text-slate-300">Orders: {row.orders}</p>
    </div>
  );
}

export default function Sales() {
  const navigate = useNavigate();
  const [range, setRange] = useState("week");
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let stopped = false;
    setData(null);
    setError("");
    api
      .get("/admin/stats", { params: { range } })
      .then(({ data }) => !stopped && setData(data))
      .catch((err) => {
        if ([401, 403].includes(err.response?.status)) {
          localStorage.removeItem("auth");
          navigate("/login");
        } else if (!stopped) {
          setError("Sales could not be loaded");
        }
      });
    return () => {
      stopped = true;
    };
  }, [range]);

  const maxQty = data ? Math.max(1, ...data.topItems.map((t) => t.quantity)) : 1;

  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader title="Sales" subtitle="Revenue, orders and best sellers">
        <div className="flex gap-1 rounded-xl bg-night-800 p-1 text-sm">
          {RANGES.map((r) => (
            <button
              key={r.key}
              onClick={() => setRange(r.key)}
              className={`rounded-lg px-4 py-1.5 font-semibold ${
                range === r.key ? "bg-gold-400 text-night-950" : "text-slate-300 hover:text-white"
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </PageHeader>

      {error && <p className="mb-4 rounded-xl bg-red-500/10 p-3 text-sm text-red-300 ring-1 ring-red-400/30">{error}</p>}

      {!data && !error && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-24 animate-pulse rounded-2xl bg-night-800" />
          ))}
        </div>
      )}

      {data && (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Card icon="🪙" title="Revenue" value={money(data.revenue)} tone="from-amber-900/60" />
            <Card icon="🛒" title="Orders" value={data.totalOrders.toLocaleString("en-PK")} tone="from-emerald-900/60" />
            <Card icon="⭐" title="Average order" value={money(data.averageOrder)} tone="from-violet-900/60" />
            <Card icon="🚫" title="Cancelled" value={data.cancelled} tone="from-slate-700/60" />
          </div>

          <div className="grid gap-5 xl:grid-cols-5">
            <Panel className="xl:col-span-3">
              <h2 className="mb-4 text-lg font-bold text-white">📊 Revenue by day</h2>
              {data.byDay.length === 0 ? (
                <p className="py-16 text-center text-sm text-slate-500">No sales in this period</p>
              ) : (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.byDay} margin={{ top: 8, right: 4, left: -8, bottom: 0 }}>
                      <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
                      <XAxis dataKey="date" tickFormatter={(d) => d.slice(5)} stroke="#64748b" tick={{ fontSize: 11 }} />
                      <YAxis stroke="#64748b" tick={{ fontSize: 11 }} tickFormatter={(v) => (v >= 1000 ? `${Math.round(v / 100) / 10}K` : v)} />
                      <Tooltip content={<BarTip />} cursor={{ fill: "rgba(255,255,255,0.05)" }} />
                      <Bar dataKey="revenue" fill="#f6b93b" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Panel>

            <Panel className="xl:col-span-2">
              <h2 className="mb-4 text-lg font-bold text-white">🏆 Best sellers</h2>
              {data.topItems.length === 0 && <p className="py-12 text-center text-sm text-slate-500">No sales in this period</p>}
              <ol className="space-y-4">
                {data.topItems.map((item, i) => (
                  <li key={item.name}>
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="flex min-w-0 items-center gap-2">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gold-400/20 text-xs font-bold text-gold-300">
                          {i + 1}
                        </span>
                        <span className="truncate font-semibold text-white">{item.name}</span>
                      </span>
                      <span className="shrink-0 text-slate-400">
                        {item.quantity} sold · {money(item.revenue)}
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/10">
                      <div className="h-full rounded-full bg-gradient-to-r from-gold-400 to-gold-500" style={{ width: `${(item.quantity / maxQty) * 100}%` }} />
                    </div>
                  </li>
                ))}
              </ol>
            </Panel>
          </div>

          <Panel>
            <h2 className="mb-3 text-lg font-bold text-white">🧾 Recent orders</h2>
            {data.recentOrders.length === 0 && <p className="py-8 text-center text-sm text-slate-500">No orders in this period</p>}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-xs uppercase text-slate-500">
                  <tr>
                    <th className="pb-2 pr-3">#</th>
                    <th className="pb-2 pr-3">Table</th>
                    <th className="pb-2 pr-3">Items</th>
                    <th className="pb-2 pr-3">Total</th>
                    <th className="pb-2 pr-3">Status</th>
                    <th className="pb-2">Time</th>
                  </tr>
                </thead>
                <tbody>
                  {data.recentOrders.map((o) => {
                    const s = STATUS[o.status] || STATUS.served;
                    return (
                      <tr key={o._id} className="border-t border-white/5">
                        <td className="py-3 pr-3 font-semibold text-white">#{o.orderNumber}</td>
                        <td className="pr-3">T{o.tableNumber}</td>
                        <td className="pr-3">{o.itemCount}</td>
                        <td className="whitespace-nowrap pr-3">{money(o.total)}</td>
                        <td className="pr-3">
                          <span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${s.cls}`}>{s.label}</span>
                        </td>
                        <td className="whitespace-nowrap text-slate-400">
                          {new Date(o.createdAt).toLocaleString("en-PK", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>
      )}
    </div>
  );
}