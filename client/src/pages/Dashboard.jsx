import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Area, ComposedChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api, getAuth } from "../api";
import PageHeader from "../components/PageHeader";

const money = (n) => `Rs ${Number(n || 0).toLocaleString("en-PK")}`;

const TONES = {
  blue: { card: "from-sky-900/70", icon: "bg-sky-600", stroke: "#38bdf8" },
  green: { card: "from-emerald-900/60", icon: "bg-emerald-600", stroke: "#34d399" },
  gold: { card: "from-amber-900/60", icon: "bg-amber-600", stroke: "#fbbf24" },
  purple: { card: "from-violet-900/60", icon: "bg-violet-600", stroke: "#a78bfa" },
};

const STATUS = {
  new: { label: "New", cls: "bg-sky-500/15 text-sky-300 ring-sky-400/30" },
  preparing: { label: "Preparing", cls: "bg-amber-500/15 text-amber-300 ring-amber-400/30" },
  ready: { label: "Ready", cls: "bg-emerald-500/15 text-emerald-300 ring-emerald-400/30" },
  served: { label: "Served", cls: "bg-violet-500/15 text-violet-300 ring-violet-400/30" },
  cancelled: { label: "Cancelled", cls: "bg-slate-500/15 text-slate-400 ring-slate-400/30" },
};

const QUICK = [
  { to: "/admin/tables", icon: "▦", label: "View QR Codes", cls: "from-sky-600 to-sky-800" },
  { to: "/admin/menu", icon: "＋", label: "Add Menu Item", cls: "from-amber-500 to-amber-700" },
  { to: "/admin/tables", icon: "🪑", label: "Manage Tables", cls: "from-violet-600 to-violet-800" },
  { to: "/kitchen", icon: "👨‍🍳", label: "Kitchen Panel", cls: "from-emerald-600 to-emerald-800" },
];

const dayLabel = (iso, days) => {
  const d = new Date(`${iso}T12:00:00`);
  return days <= 7
    ? d.toLocaleDateString("en-US", { weekday: "short" })
    : d.toLocaleDateString("en-US", { day: "numeric", month: "short" });
};

function Spark({ data, stroke }) {
  if (!data || data.length < 2) return null;
  const w = 120;
  const h = 40;
  const max = Math.max(...data, 1);
  const min = Math.min(...data, 0);
  const span = max - min || 1;
  const pts = data
    .map((v, i) => `${(i / (data.length - 1)) * w},${h - 4 - ((v - min) / span) * (h - 8)}`)
    .join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-8 w-24" fill="none">
      <polyline points={pts} stroke={stroke} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Trend({ value, days }) {
  if (value === null || value === undefined) {
    return <span className="text-xs text-slate-500">No earlier data</span>;
  }
  const up = value >= 0;
  return (
    <span className={`text-xs font-semibold ${up ? "text-emerald-400" : "text-red-400"}`}>
      {up ? "↑" : "↓"} {Math.abs(value)}% <span className="font-normal text-slate-500">vs prev {days}d</span>
    </span>
  );
}

function StatCard({ icon, label, value, trend, spark, tone, days }) {
  const t = TONES[tone];
  return (
    <div className={`relative overflow-hidden rounded-2xl bg-gradient-to-br ${t.card} to-night-800 p-5 ring-1 ring-white/10`}>
      <div className="flex items-center gap-3">
        <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-xl ${t.icon}`}>{icon}</span>
        <div className="min-w-0">
          <p className="truncate text-sm text-slate-300">{label}</p>
          <p className="truncate text-2xl font-extrabold text-white">{value}</p>
        </div>
      </div>
      <div className="mt-3 flex items-end justify-between gap-2">
        <Trend value={trend} days={days} />
        <div className="shrink-0">
          <Spark data={spark} stroke={t.stroke} />
        </div>
      </div>
    </div>
  );
}

function ChartTip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  return (
    <div className="rounded-xl border border-white/10 bg-night-800 px-3 py-2 text-xs shadow-xl">
      <p className="mb-1 font-semibold text-white">{row.date}</p>
      <p className="text-sky-300">Revenue: {money(row.revenue)}</p>
      <p className="text-amber-300">Orders: {row.orders}</p>
    </div>
  );
}

const Panel = ({ children, className = "" }) => (
  <section className={`rounded-2xl bg-night-900 p-5 ring-1 ring-white/10 ${className}`}>{children}</section>
);

export default function Dashboard() {
  const navigate = useNavigate();
  const auth = getAuth();
  const [range, setRange] = useState("7");
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let stopped = false;
    const load = () =>
      api
        .get("/admin/dashboard", { params: { range } })
        .then(({ data }) => {
          if (stopped) return;
          setData(data);
          setError("");
        })
        .catch((err) => {
          if ([401, 403].includes(err.response?.status)) {
            localStorage.removeItem("auth");
            navigate("/login");
          } else if (!stopped) {
            setError("Could not load dashboard data");
          }
        });
    load();
    const timer = setInterval(load, 30000);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [range]);

  const days = Number(range);
  const maxQty = data ? Math.max(1, ...data.topItems.map((t) => t.quantity)) : 1;

  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader title="Dashboard" subtitle={`Welcome back, ${auth.user?.name || "Admin"}! 👋`} />

      {error && <p className="mb-4 rounded-xl bg-red-500/10 p-3 text-sm text-red-300 ring-1 ring-red-400/30">{error}</p>}

      {!data && !error && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-28 animate-pulse rounded-2xl bg-night-800" />
          ))}
        </div>
      )}

      {data && (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard icon="📱" label="Total QR Scans" tone="blue" days={days} value={data.cards.scans.value.toLocaleString("en-PK")} trend={data.cards.scans.trend} spark={data.cards.scans.spark} />
            <StatCard icon="🛒" label="Total Orders" tone="green" days={days} value={data.cards.orders.value.toLocaleString("en-PK")} trend={data.cards.orders.trend} spark={data.cards.orders.spark} />
            <StatCard icon="🪙" label="Total Revenue" tone="gold" days={days} value={money(data.cards.revenue.value)} trend={data.cards.revenue.trend} spark={data.cards.revenue.spark} />
            <StatCard icon="⭐" label="Average Order" tone="purple" days={days} value={money(data.cards.average.value)} trend={data.cards.average.trend} spark={data.cards.average.spark} />
          </div>

          <div className="grid gap-5 xl:grid-cols-5">
            <Panel className="xl:col-span-3">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-bold text-white">📊 Sales Overview</h2>
                <div className="flex gap-1 rounded-xl bg-night-800 p-1 text-sm">
                  {[["7", "7D"], ["30", "30D"]].map(([v, label]) => (
                    <button
                      key={v}
                      onClick={() => setRange(v)}
                      className={`rounded-lg px-4 py-1.5 font-semibold ${
                        range === v ? "bg-gold-400 text-night-950" : "text-slate-300 hover:text-white"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mb-2 flex gap-4 text-xs text-slate-400">
                <span><span className="mr-1 inline-block h-2 w-2 rounded-full bg-amber-400" />Orders</span>
                <span><span className="mr-1 inline-block h-2 w-2 rounded-full bg-sky-400" />Revenue</span>
              </div>

              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={data.series} margin={{ top: 8, right: 4, left: -8, bottom: 0 }}>
                    <defs>
                      <linearGradient id="gRev" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#38bdf8" stopOpacity={0.35} />
                        <stop offset="100%" stopColor="#38bdf8" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="gOrd" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#fbbf24" stopOpacity={0.35} />
                        <stop offset="100%" stopColor="#fbbf24" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
                    <XAxis dataKey="date" tickFormatter={(d) => dayLabel(d, days)} stroke="#64748b" tick={{ fontSize: 11 }} interval={days > 7 ? 3 : 0} />
                    <YAxis yAxisId="rev" stroke="#64748b" tick={{ fontSize: 11 }} tickFormatter={(v) => (v >= 1000 ? `${Math.round(v / 100) / 10}K` : v)} />
                    <YAxis yAxisId="ord" orientation="right" stroke="#64748b" tick={{ fontSize: 11 }} allowDecimals={false} />
                    <Tooltip content={<ChartTip />} />
                    <Area yAxisId="rev" type="monotone" dataKey="revenue" stroke="#38bdf8" strokeWidth={2.5} fill="url(#gRev)" />
                    <Area yAxisId="ord" type="monotone" dataKey="orders" stroke="#fbbf24" strokeWidth={2.5} fill="url(#gOrd)" />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </Panel>

            <Panel className="xl:col-span-2">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-lg font-bold text-white">🧾 Recent Orders</h2>
                <Link to="/admin/sales" className="text-sm font-semibold text-gold-400 hover:underline">View All →</Link>
              </div>
              {data.recentOrders.length === 0 && <p className="py-8 text-center text-sm text-slate-500">No orders yet</p>}
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="text-xs uppercase text-slate-500">
                    <tr>
                      <th className="pb-2 pr-2">#</th>
                      <th className="pb-2 pr-2">Table</th>
                      <th className="pb-2 pr-2">Items</th>
                      <th className="pb-2 pr-2">Total</th>
                      <th className="pb-2">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.recentOrders.map((o) => {
                      const s = STATUS[o.status] || STATUS.served;
                      return (
                        <tr key={o._id} className="border-t border-white/5">
                          <td className="py-3 pr-2 font-semibold text-white">#{o.orderNumber}</td>
                          <td className="pr-2">T{o.tableNumber}</td>
                          <td className="max-w-[9rem] truncate pr-2 text-slate-400">{o.items}</td>
                          <td className="whitespace-nowrap pr-2">{money(o.total)}</td>
                          <td>
                            <span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${s.cls}`}>{s.label}</span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Panel>
          </div>

          <div className="grid gap-5 lg:grid-cols-3">
            <Panel>
              <h2 className="mb-4 text-lg font-bold text-white">⚡ Quick Actions</h2>
              <div className="grid grid-cols-2 gap-3">
                {QUICK.map((q) => (
                  <Link
                    key={q.label}
                    to={q.to}
                    className={`flex flex-col items-center justify-center gap-2 rounded-2xl bg-gradient-to-br ${q.cls} p-4 text-center text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:shadow-lg`}
                  >
                    <span className="text-3xl">{q.icon}</span>
                    {q.label}
                  </Link>
                ))}
              </div>
            </Panel>

            <Panel>
              <h2 className="mb-4 text-lg font-bold text-white">👑 Top Menu Items</h2>
              {data.topItems.length === 0 && <p className="py-8 text-center text-sm text-slate-500">No sales yet</p>}
              <ol className="space-y-4">
                {data.topItems.map((t, i) => (
                  <li key={t.id} className="flex items-center gap-3">
                    <span className="w-4 text-lg font-extrabold text-gold-400">{i + 1}</span>
                    <div className="relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white/5 text-2xl">
                      {t.emoji || "🍽️"}
                      {t.image && (
                        <img
                          src={t.image}
                          alt={t.name}
                          className="absolute inset-0 h-full w-full object-cover"
                          onError={(e) => (e.currentTarget.style.display = "none")}
                        />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate font-semibold text-white">{t.name}</p>
                        <p className="shrink-0 text-sm font-semibold text-white">{money(t.price)}</p>
                      </div>
                      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/10">
                        <div className="h-full rounded-full bg-gradient-to-r from-gold-400 to-gold-500" style={{ width: `${(t.quantity / maxQty) * 100}%` }} />
                      </div>
                      <p className="mt-1 text-xs text-slate-500">{t.quantity} sold</p>
                    </div>
                  </li>
                ))}
              </ol>
            </Panel>

            <section
              className="relative flex flex-col justify-between overflow-hidden rounded-2xl p-5 ring-1 ring-amber-400/30"
              style={{
                backgroundImage: "linear-gradient(90deg, rgba(7,13,26,.96) 35%, rgba(7,13,26,.35)), url(/kitchen.jpg)",
                backgroundSize: "cover",
                backgroundPosition: "center",
                minHeight: "13rem",
              }}
            >
              <div className="flex items-start justify-between gap-2">
                <h2 className="text-lg font-bold text-white">👨‍🍳 Kitchen Panel</h2>
                <span className="rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-400/30">
                  {data.active} active {data.active === 1 ? "order" : "orders"}
                </span>
              </div>
              <div>
                <p className="mb-4 max-w-[14rem] text-sm text-slate-300">Manage orders & prepare food efficiently from the kitchen.</p>
                <Link to="/kitchen" className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-gold-400 to-gold-500 px-4 py-2.5 text-sm font-bold text-night-950">
                  Open Kitchen Panel →
                </Link>
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}