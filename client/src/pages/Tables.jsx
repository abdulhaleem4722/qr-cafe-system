import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { api, getAuth } from "../api";
import PageHeader from "../components/PageHeader";

const inputCls =
  "w-full rounded-xl border border-white/10 bg-night-800 px-3 py-2.5 text-sm text-white outline-none placeholder:text-slate-500 focus:border-gold-400";
const goldBtn =
  "rounded-xl bg-gradient-to-r from-gold-400 to-gold-500 px-4 py-2.5 text-sm font-bold text-night-950 disabled:opacity-60";
const ghostBtn = "rounded-xl bg-white/10 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/15 disabled:opacity-50";

export default function Tables() {
  const navigate = useNavigate();
  const auth = getAuth();
  const [tables, setTables] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [baseUrl, setBaseUrl] = useState(window.location.origin);
  const [copied, setCopied] = useState(null);
  const [adding, setAdding] = useState(false);

  const load = async () => {
    try {
      const { data } = await api.get("/admin/tables");
      setTables(data);
      setLoaded(true);
    } catch (err) {
      if ([401, 403].includes(err.response?.status)) {
        localStorage.removeItem("auth");
        navigate("/login");
      } else {
        setError("Tables could not be loaded");
      }
    }
  };

  useEffect(() => {
    load();
  }, []);

  const addTable = async () => {
    setError("");
    setAdding(true);
    const next = tables.length ? Math.max(...tables.map((t) => t.number)) + 1 : 1;
    try {
      await api.post("/admin/tables", { number: next });
      await load();
    } catch (err) {
      setError(err.response?.data?.message || "Table could not be added");
    } finally {
      setAdding(false);
    }
  };

  const deleteTable = async (table) => {
    if (!window.confirm(`Delete Table ${table.number}? Its printed QR will stop working.`)) return;
    setError("");
    try {
      await api.delete(`/admin/tables/${table._id}`);
      await load();
    } catch (err) {
      setError(err.response?.data?.message || "Table could not be deleted");
    }
  };

  const linkFor = (number) => `${baseUrl.trim().replace(/\/$/, "")}/menu/${auth.slug}/table/${number}`;
  const baseOk = /^https?:\/\/[^\s/]+/i.test(baseUrl.trim());

  const copy = async (table) => {
    try {
      await navigator.clipboard.writeText(linkFor(table.number));
      setCopied(table._id);
      setTimeout(() => setCopied(null), 1500);
    } catch {
      /* clipboard band ho to koi baat nahi */
    }
  };

  return (
    <div className="mx-auto max-w-7xl print:max-w-none">
      <PageHeader title="Tables & QR Codes" subtitle={`${tables.length} tables · one QR per table`}>
        <button onClick={addTable} disabled={adding} className={goldBtn}>
          {adding ? "Adding..." : "+ Add Table"}
        </button>
        <button onClick={() => window.print()} disabled={tables.length === 0 || !baseOk} className={ghostBtn}>
          🖨️ Print QR codes
        </button>
      </PageHeader>

      {error && <p className="mb-4 rounded-xl bg-red-500/10 p-3 text-sm text-red-300 ring-1 ring-red-400/30 print:hidden">{error}</p>}

      <section className="mb-6 rounded-2xl bg-night-900 p-5 ring-1 ring-white/10 print:hidden">
        <label className="mb-1 block text-xs font-semibold text-slate-400">Website link (QR codes will open this address)</label>
        <input value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} className={inputCls} placeholder="https://your-cafe-site.com" />
        {!baseOk && <p className="mt-2 text-sm text-red-300">Link http:// ya https:// se shuru hona chahiye</p>}
        {/localhost|127\.0\.0\.1/.test(baseUrl) && (
          <p className="mt-2 text-sm text-amber-300">
            ⚠️ Abhi link <b>localhost</b> hai, jo sirf aap ke apne computer par chalta hai. Customer ke phone par chalane ke liye
            website internet par deploy hone ke baad asli link yahan likhen, phir QR print karen.
          </p>
        )}
      </section>

      {!loaded && !error && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-64 animate-pulse rounded-2xl bg-night-800" />
          ))}
        </div>
      )}

      {loaded && tables.length === 0 && (
        <div className="rounded-2xl border-2 border-dashed border-white/10 py-16 text-center text-slate-500 print:hidden">
          <p className="text-4xl">🪑</p>
          <p className="mt-2">No tables yet. Add your first table.</p>
        </div>
      )}

      {baseOk && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 print:grid-cols-3 print:gap-6">
          {tables.map((table) => (
            <article
              key={table._id}
              className="break-inside-avoid rounded-2xl bg-white p-5 text-center text-stone-900 shadow-lg print:border print:border-stone-300 print:shadow-none"
            >
              <p className="text-lg font-extrabold text-amber-700">{auth.restaurantName}</p>
              <p className="text-xs text-stone-500">Scan to view the menu & order</p>
              <div className="my-3 flex justify-center">
                <QRCodeSVG value={linkFor(table.number)} size={160} level="M" />
              </div>
              <p className="text-2xl font-extrabold">Table {table.number}</p>

              <div className="mt-3 flex justify-center gap-2 text-xs print:hidden">
                <button onClick={() => copy(table)} className="rounded-lg bg-stone-100 px-3 py-1.5 font-semibold hover:bg-stone-200">
                  {copied === table._id ? "✓ Copied" : "Copy link"}
                </button>
                <a href={linkFor(table.number)} target="_blank" rel="noreferrer" className="rounded-lg bg-stone-100 px-3 py-1.5 font-semibold hover:bg-stone-200">
                  Open
                </a>
                <button onClick={() => deleteTable(table)} className="rounded-lg bg-red-50 px-3 py-1.5 font-semibold text-red-600 hover:bg-red-100">
                  Delete
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}