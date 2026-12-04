import { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { api } from "../api";

export default function Menu() {
  const { slug, tableNumber } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [cart, setCart] = useState({});
  const [showCart, setShowCart] = useState(false);
  const [note, setNote] = useState("");
  const [placing, setPlacing] = useState(false);
  const [orderError, setOrderError] = useState("");
  const [placed, setPlaced] = useState(null);

  useEffect(() => {
    api
      .get(`/menu/${slug}`)
      .then(({ data }) => setData(data))
      .catch((err) => setError(err.response?.data?.message || "Menu load nahi hua"));
  }, [slug]);

  const allItems = useMemo(() => (data ? data.menu.flatMap((c) => c.items) : []), [data]);

  const lines = allItems
    .filter((item) => cart[item._id])
    .map((item) => ({ ...item, quantity: cart[item._id] }));
  const count = lines.reduce((sum, l) => sum + l.quantity, 0);
  const total = lines.reduce((sum, l) => sum + l.price * l.quantity, 0);

  const add = (id) => setCart((c) => ({ ...c, [id]: Math.min((c[id] || 0) + 1, 20) }));
  const remove = (id) =>
    setCart((c) => {
      const next = { ...c, [id]: (c[id] || 0) - 1 };
      if (next[id] <= 0) delete next[id];
      return next;
    });

  const placeOrder = async () => {
    setOrderError("");
    setPlacing(true);
    try {
      const { data: order } = await api.post(`/orders/${slug}`, {
        tableNumber: Number(tableNumber),
        note,
        items: lines.map((l) => ({ menuItemId: l._id, quantity: l.quantity })),
      });
      setPlaced(order);
      setCart({});
      setNote("");
      setShowCart(false);
    } catch (err) {
      setOrderError(err.response?.data?.message || "Order nahi ja saka, dobara koshish karen");
    } finally {
      setPlacing(false);
    }
  };

  if (error) {
    return <p className="p-6 text-center text-red-600">{error}</p>;
  }
  if (!data) {
    return <p className="p-6 text-center text-gray-500">Menu load ho raha hai...</p>;
  }

  const { restaurant, menu } = data;
  const color = restaurant.themeColor;

  if (placed) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-gray-50 px-6 text-center">
        <div className="text-5xl">✅</div>
        <h1 className="text-2xl font-bold">Order mil gaya!</h1>
        <p className="text-gray-600">
          Order #{placed.orderNumber} · Table {placed.tableNumber}
        </p>
        <p className="text-lg font-semibold">
          Total: {restaurant.currency} {placed.total}
        </p>
        <p className="text-sm text-gray-500">Aap ka order kitchen tak pahunch gaya hai.</p>
        <button
          onClick={() => setPlaced(null)}
          className="mt-2 rounded-lg px-5 py-2 font-medium text-white"
          style={{ backgroundColor: color }}
        >
          Aur order karen
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 pb-24">
      <header className="px-4 py-5 text-white" style={{ backgroundColor: color }}>
        <h1 className="text-2xl font-bold">{restaurant.name}</h1>
        <p className="text-sm opacity-90">Table {tableNumber}</p>
      </header>

      <nav className="sticky top-0 z-10 flex gap-2 overflow-x-auto bg-white px-4 py-2 shadow-sm">
        {menu.map((cat) => (
          <a
            key={cat._id}
            href={`#cat-${cat._id}`}
            className="whitespace-nowrap rounded-full border border-gray-300 px-3 py-1 text-sm"
          >
            {cat.name}
          </a>
        ))}
      </nav>

      <main className="space-y-6 px-4 py-4">
        {menu.map((cat) => (
          <section key={cat._id} id={`cat-${cat._id}`} className="scroll-mt-14">
            <h2 className="mb-2 text-lg font-semibold">{cat.name}</h2>
            <div className="space-y-3">
              {cat.items.map((item) => (
                <div
                  key={item._id}
                  className={`flex items-center justify-between gap-3 rounded-xl bg-white p-3 shadow-sm ${
                    item.isAvailable ? "" : "opacity-50"
                  }`}
                >
                  <div className="flex-1">
                    <p className="font-medium">{item.name}</p>
                    {item.description && <p className="text-sm text-gray-500">{item.description}</p>}
                    <p className="mt-1 text-sm font-semibold">
                      {restaurant.currency} {item.price}
                    </p>
                  </div>

                  {!item.isAvailable ? (
                    <span className="text-sm text-gray-500">Khatam</span>
                  ) : cart[item._id] ? (
                    <div className="flex items-center gap-2">
                      <button onClick={() => remove(item._id)} className="h-8 w-8 rounded-full border text-lg">
                        −
                      </button>
                      <span className="w-5 text-center">{cart[item._id]}</span>
                      <button
                        onClick={() => add(item._id)}
                        className="h-8 w-8 rounded-full text-lg text-white"
                        style={{ backgroundColor: color }}
                      >
                        +
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => add(item._id)}
                      className="rounded-lg px-4 py-1.5 text-sm font-medium text-white"
                      style={{ backgroundColor: color }}
                    >
                      Add
                    </button>
                  )}
                </div>
              ))}
            </div>
          </section>
        ))}
      </main>

      {count > 0 && !showCart && (
        <div className="fixed inset-x-0 bottom-0 p-3">
          <button
            onClick={() => setShowCart(true)}
            className="flex w-full items-center justify-between rounded-xl px-4 py-3 font-medium text-white shadow-lg"
            style={{ backgroundColor: color }}
          >
            <span>Cart dekhen ({count})</span>
            <span>
              {restaurant.currency} {total}
            </span>
          </button>
        </div>
      )}

      {showCart && (
        <div className="fixed inset-0 z-20 flex items-end bg-black/50" onClick={() => setShowCart(false)}>
          <div
            className="max-h-[85vh] w-full overflow-y-auto rounded-t-2xl bg-white p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-bold">Aap ka order</h2>
              <button onClick={() => setShowCart(false)} className="text-gray-500">
                Band karen
              </button>
            </div>

            <ul className="space-y-2">
              {lines.map((l) => (
                <li key={l._id} className="flex items-center justify-between gap-2">
                  <div className="flex-1">
                    <p className="text-sm font-medium">{l.name}</p>
                    <p className="text-xs text-gray-500">
                      {restaurant.currency} {l.price} × {l.quantity}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button onClick={() => remove(l._id)} className="h-7 w-7 rounded-full border">
                      −
                    </button>
                    <span className="w-4 text-center text-sm">{l.quantity}</span>
                    <button onClick={() => add(l._id)} className="h-7 w-7 rounded-full border">
                      +
                    </button>
                  </div>
                </li>
              ))}
            </ul>

            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={200}
              placeholder="Koi khaas hidayat? (jaise: kam cheeni)"
              className="mt-3 w-full rounded-lg border border-gray-300 p-2 text-sm outline-none"
              rows={2}
            />

            <div className="mt-3 flex items-center justify-between font-semibold">
              <span>Total</span>
              <span>
                {restaurant.currency} {total}
              </span>
            </div>

            {orderError && <p className="mt-2 text-sm text-red-600">{orderError}</p>}

            <button
              onClick={placeOrder}
              disabled={placing}
              className="mt-3 w-full rounded-xl py-3 font-medium text-white disabled:opacity-60"
              style={{ backgroundColor: color }}
            >
              {placing ? "Order ja raha hai..." : "Order karen"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}