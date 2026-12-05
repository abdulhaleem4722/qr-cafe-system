import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { api, getAuth } from "../api";

export default function Tables() {
  const navigate = useNavigate();
  const auth = getAuth();
  const [tables, setTables] = useState([]);
  const [error, setError] = useState("");
  const [baseUrl, setBaseUrl] = useState(window.location.origin);

  const logout = () => {
    localStorage.removeItem("auth");
    navigate("/login");
  };

  const load = async () => {
    try {
      const { data } = await api.get("/admin/tables");
      setTables(data);
    } catch (err) {
      if ([401, 403].includes(err.response?.status)) logout();
      else setError("Tables load nahi huay");
    }
  };

  useEffect(() => {
    if (!auth || auth.user.role !== "admin") {
      navigate("/login");
      return;
    }
    load();
  }, []);

  const addTable = async () => {
    setError("");
    const next = tables.length ? Math.max(...tables.map((t) => t.number)) + 1 : 1;
    try {
      await api.post("/admin/tables", { number: next });
      await load();
    } catch (err) {
      setError(err.response?.data?.message || "Table add nahi hui");
    }
  };

  const deleteTable = async (table) => {
    if (!window.confirm(`Table ${table.number} hata den?`)) return;
    setError("");
    try {
      await api.delete(`/admin/tables/${table._id}`);
      await load();
    } catch (err) {
      setError(err.response?.data?.message || "Table nahi hati");
    }
  };

  if (!auth) return null;

  const menuLink = (number) =>
    `${baseUrl.replace(/\/$/, "")}/menu/${auth.slug}/table/${number}`;

  return (
    <div className="min-h-screen bg-gray-100">
      <header className="flex items-center justify-between bg-amber-600 px-6 py-3 text-white print:hidden">
        <div>
          <h1 className="text-xl font-bold">Tables aur QR Codes</h1>
          <p className="text-sm opacity-90">{auth.restaurantName}</p>
        </div>
        <button
          onClick={() => navigate("/admin")}
          className="rounded-lg bg-white/20 px-3 py-1 text-sm hover:bg-white/30"
        >
          Wapis Admin
        </button>
      </header>

      <main className="mx-auto max-w-5xl space-y-4 p-4">
        <div className="space-y-3 rounded-xl bg-white p-4 shadow print:hidden">
          <div>
            <label className="text-sm text-gray-600">Website ka link (QR isi link par le jaye ga)</label>
            <input
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-amber-500"
            />
            {baseUrl.includes("localhost") && (
              <p className="mt-1 text-sm text-amber-700">
                Abhi link `localhost` hai, jo sirf aap ke computer par chalta hai. Customer ke phone par
                chalane ke liye website internet par deploy hone ke baad asli link yahan likhen, phir QR print karen.
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <button onClick={addTable} className="rounded-lg bg-amber-600 px-4 py-2 font-medium text-white hover:bg-amber-700">
              + Naya table
            </button>
            <button
              onClick={() => window.print()}
              disabled={tables.length === 0}
              className="rounded-lg border px-4 py-2 font-medium disabled:opacity-50"
            >
              Print karen
            </button>
          </div>

          {error && <p className="text-sm text-red-600">{error}</p>}
        </div>

        {tables.length === 0 && <p className="text-gray-500 print:hidden">Abhi koi table nahi hai.</p>}

        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 print:grid-cols-3">
          {tables.map((table) => (
            <div key={table._id} className="break-inside-avoid rounded-xl bg-white p-4 text-center shadow print:shadow-none print:border">
              <p className="font-semibold text-amber-700">{auth.restaurantName}</p>
              <div className="my-3 flex justify-center">
                <QRCodeSVG value={menuLink(table.number)} size={150} />
              </div>
              <p className="text-xl font-bold">Table {table.number}</p>
              <p className="text-xs text-gray-500">Menu dekhne aur order karne ke liye scan karen</p>
              <button
                onClick={() => deleteTable(table)}
                className="mt-2 text-sm text-red-600 hover:underline print:hidden"
              >
                Hatayen
              </button>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}