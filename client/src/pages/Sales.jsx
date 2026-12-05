import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, getAuth } from "../api";

const RANGES = [
  { key: "today", label: "Aaj" },
  { key: "week", label: "7 din" },
  { key: "month", label: "30 din" },
];

const STATUS_LABEL = {
  new: "Naya",
  preparing: "Ban raha hai",
  ready: "Tayyar",
  served: "Serve hua",
  cancelled: "Cancel",
};

const money = (n) => `Rs ${Number(n).toLocaleString("en-PK")}`;

function Card({ title, value }) {
  return (
    <div className="rounded-xl bg-white p-4 shadow">
      <p className="text-sm text-gray-500">{title}</p>
      <p className="mt-1 text-2xl font-bold text-gray-800">{value}</p>
    </div>
  );
}

export default function Sales() {
  const navigate = useNavigate();
  const auth = getAuth();
  const [range, setRange] = useState("today");
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!auth || auth.user.role !== "admin") {
      navigate("/login");
      return;
    }
    setError("");
    api
      .get("/admin/stats", { params: { range } })
      .then(({ data }) => setData(data))
      .catch((err) => {
        if ([401, 403].includes(err.response?.status)) {
          localStorage.removeItem("auth");
          navigate("/login");
        } else {
          setError("Sales load nahi huin");
        }
      });
  }, [range]);

  if (!auth) return null;

  const maxDay = data ? Math.max(1, ...data.byDay.map((d) => d.revenue)) : 1;

  return (
    <div className="min-h-screen bg-gray-100">
      <header className="flex items-center justify-between bg-amber-600 px-6 py-3 text-white">
        <div>
          <h1 className="text-xl font-bold">Sales aur Orders</h1>
          <p className="text-sm opacity-90">{auth.restaurantName}</p>
        </div>
        <button
          onClick={() => navigate("/admin")}
          className="rounded-lg bg-white/20 px-3 py-1 text-sm hover:bg-white/30"
        >
          Wapis Admin
        </button>
      </header>

      <main className="mx-auto max-w-4xl space-y-4 p-4">
        <div className="flex gap-2">
          {RANGES.map((r) => (
            <button
              key={r.key}
              onClick={() => setRange(r.key)}
              className={`rounded-full px-4 py-1.5 text-sm font-medium ${
                range === r.key ? "bg-amber-600 text-white" : "bg-white text-gray-700 shadow"
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>

        {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-600">{error}</p>}
        {!data && !error && <p className="text-gray-500">Load ho raha hai...</p>}

        {data && (
          <>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <Card title="Kamai" value={money(data.revenue)} />
              <Card title="Orders" value={data.totalOrders} />
              <Card title="Average order" value={money(data.averageOrder)} />
              <Card title="Cancel" value={data.cancelled} />
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <section className="rounded-xl bg-white p-4 shadow">
                <h2 className="mb-3 font-semibold">Sab se zyada bikne wale items</h2>
                {data.topItems.length === 0 && <p className="text-sm text-gray-400">Abhi koi data nahi</p>}
                <ol className="space-y-2 text-sm">
                  {data.topItems.map((item, i) => (
                    <li key={item.name} className="flex items-center justify-between">
                      <span>
                        {i + 1}. {item.name}
                      </span>
                      <span className="text-gray-600">
                        {item.quantity} bike · {money(item.revenue)}
                      </span>
                    </li>
                  ))}
                </ol>
              </section>

              <section className="rounded-xl bg-white p-4 shadow">
                <h2 className="mb-3 font-semibold">Din ke hisaab se</h2>
                {data.byDay.length === 0 && <p className="text-sm text-gray-400">Abhi koi data nahi</p>}
                <div className="space-y-2 text-sm">
                  {data.byDay.map((d) => (
                    <div key={d.date}>
                      <div className="flex justify-between">
                        <span>{d.date}</span>
                        <span className="text-gray-600">
                          {d.orders} orders · {money(d.revenue)}
                        </span>
                      </div>
                      <div className="mt-1 h-2 rounded bg-gray-100">
                        <div
                          className="h-2 rounded bg-amber-500"
                          style={{ width: `${(d.revenue / maxDay) * 100}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>

            <section className="rounded-xl bg-white p-4 shadow">
              <h2 className="mb-3 font-semibold">Haal ke orders</h2>
              {data.recentOrders.length === 0 && <p className="text-sm text-gray-400">Abhi koi order nahi</p>}
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="text-gray-500">
                    <tr>
                      <th className="py-1 pr-3">#</th>
                      <th className="pr-3">Table</th>
                      <th className="pr-3">Items</th>
                      <th className="pr-3">Total</th>
                      <th className="pr-3">Status</th>
                      <th>Waqt</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.recentOrders.map((o) => (
                      <tr key={o._id} className="border-t">
                        <td className="py-1.5 pr-3 font-medium">{o.orderNumber}</td>
                        <td className="pr-3">{o.tableNumber}</td>
                        <td className="pr-3">{o.itemCount}</td>
                        <td className="pr-3">{money(o.total)}</td>
                        <td className="pr-3">{STATUS_LABEL[o.status] || o.status}</td>
                        <td className="whitespace-nowrap text-gray-500">
                          {new Date(o.createdAt).toLocaleString("en-PK", {
                            day: "2-digit",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}