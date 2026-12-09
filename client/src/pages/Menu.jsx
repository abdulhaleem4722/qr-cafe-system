import { useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { api } from "../api";

const STEPS = [
  { status: "new", label: "Order mil gaya", icon: "🧾", hint: "Kitchen ko aap ka order mil gaya hai" },
  { status: "preparing", label: "Ban raha hai", icon: "👨‍🍳", hint: "Aap ka order tayyar ho raha hai" },
  { status: "ready", label: "Tayyar hai", icon: "✅", hint: "Bas aap ki table par pahunchne wala hai" },
  { status: "served", label: "Serve ho gaya", icon: "🎉", hint: "Nosh farmayen, shukriya!" },
];

const TAGS = {
  popular: { label: "Popular", icon: "⭐", cls: "bg-amber-100 text-amber-800" },
  spicy: { label: "Spicy", icon: "🌶️", cls: "bg-red-100 text-red-700" },
  new: { label: "Naya", icon: "✨", cls: "bg-emerald-100 text-emerald-700" },
};

const MAX_PER_ITEM = 20;
const MAX_TOTAL = 100;

const safeColor = (c) => (/^#[0-9a-fA-F]{6}$/.test(c || "") ? c : "#b45309");
const tint = (c, alpha = "1a") => `${safeColor(c)}${alpha}`;
const money = (currency, n) => `${currency} ${Number(n).toLocaleString("en-PK")}`;

function OrderStatus({ slug, publicId, restaurant, onDone }) {
  const [order, setOrder] = useState(null);
  const [error, setError] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState("");
  const color = safeColor(restaurant.themeColor);

  useEffect(() => {
    let stopped = false;
    let timer;

    const fetchStatus = async () => {
      try {
        const { data } = await api.get(`/orders/${slug}/track/${publicId}`);
        if (stopped) return;
        setOrder(data);
        setError("");
        if (["served", "cancelled"].includes(data.status)) clearInterval(timer);
      } catch (err) {
        if (stopped) return;
        if (err.response?.status === 404) onDone();
        else setError("Status update nahi ho raha, dobara koshish ho rahi hai...");
      }
    };

    fetchStatus();
    timer = setInterval(fetchStatus, 5000);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [slug, publicId]);

  const cancelOrder = async () => {
    setCancelError("");
    setCancelling(true);
    try {
      await api.post(`/orders/${slug}/track/${publicId}/cancel`);
      setOrder((o) => ({ ...o, status: "cancelled", cancelledBy: "customer" }));
      setConfirming(false);
    } catch (err) {
      const data = err.response?.data;
      if (err.response?.status === 409) {
        setOrder((o) => ({ ...o, status: data?.status || o.status }));
        setConfirming(false);
      }
      setCancelError(data?.message || "Cancel nahi ho saka, dobara koshish karen");
    } finally {
      setCancelling(false);
    }
  };

  if (!order) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-stone-50 text-stone-500">
        Order ka status load ho raha hai...
      </div>
    );
  }

  const current = STEPS.findIndex((s) => s.status === order.status);
  const finished = ["served", "cancelled"].includes(order.status);
  const cancelled = order.status === "cancelled";

  return (
    <div className="min-h-screen bg-stone-50 pb-10">
      <header className="px-5 pb-16 pt-8 text-center text-white" style={{ backgroundColor: color }}>
        <p className="text-sm opacity-90">{restaurant.name}</p>
        <h1 className="mt-1 text-2xl font-extrabold">Order #{order.orderNumber}</h1>
        <p className="mt-1 text-sm opacity-90">Table {order.tableNumber}</p>
      </header>

      <div className="mx-auto -mt-10 max-w-md space-y-4 px-4">
        {cancelled ? (
          <div className="rounded-2xl bg-white p-5 text-center shadow-lg">
            <p className="text-4xl">{order.cancelledBy === "customer" ? "👍" : "😕"}</p>
            <p className="mt-2 font-semibold text-red-700">
              {order.cancelledBy === "customer" ? "Aap ne yeh order cancel kar diya" : "Yeh order cancel ho gaya hai"}
            </p>
            <p className="mt-1 text-sm text-stone-500">
              {order.cancelledBy === "customer"
                ? "Koi baat nahi, jab dil chahe naya order de den."
                : "Mehrbani kar ke staff se baat karen."}
            </p>
          </div>
        ) : (
          <div className="rounded-2xl bg-white p-5 shadow-lg">
            <div className="text-center">
              <p className="text-5xl">{STEPS[current]?.icon}</p>
              <p className="mt-2 text-lg font-bold">{STEPS[current]?.label}</p>
              <p className="text-sm text-stone-500">{STEPS[current]?.hint}</p>
            </div>

            <ol className="mt-5 space-y-3">
              {STEPS.map((step, i) => {
                const done = i < current || order.status === "served";
                const active = i === current && order.status !== "served";
                return (
                  <li key={step.status} className="flex items-center gap-3">
                    <span
                      className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold text-white ${
                        active ? "animate-pulse" : ""
                      }`}
                      style={{ backgroundColor: i <= current ? color : "#d6d3d1" }}
                    >
                      {done ? "✓" : i + 1}
                    </span>
                    <span className={active ? "font-semibold" : i < current ? "text-stone-700" : "text-stone-400"}>
                      {step.label}
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>
        )}

        <div className="rounded-2xl bg-white p-5 shadow">
          <h2 className="mb-2 font-semibold">Aap ka order</h2>
          <ul className="space-y-1 text-sm">
            {order.items.map((item, i) => (
              <li key={i} className="flex justify-between">
                <span>
                  {item.quantity} × {item.name}
                </span>
                <span className="text-stone-500">{money(restaurant.currency, item.quantity * item.price)}</span>
              </li>
            ))}
          </ul>
          {order.note && (
            <p className="mt-3 rounded-lg bg-stone-100 p-2 text-sm italic text-stone-600">Note: {order.note}</p>
          )}
          <div className="mt-3 flex justify-between border-t pt-3 font-bold">
            <span>Total</span>
            <span>{money(restaurant.currency, order.total)}</span>
          </div>
        </div>

        {order.status === "new" && !confirming && (
          <button
            onClick={() => {
              setCancelError("");
              setConfirming(true);
            }}
            className="w-full rounded-2xl border-2 border-red-200 bg-white py-3 font-semibold text-red-600 active:scale-[0.99]"
          >
            Order cancel karen
          </button>
        )}

        {order.status === "new" && confirming && (
          <div className="rounded-2xl border-2 border-red-200 bg-red-50 p-4 text-center">
            <p className="font-semibold text-red-800">Kya aap sach mein yeh order cancel karna chahte hain?</p>
            <div className="mt-3 flex gap-2">
              <button
                onClick={cancelOrder}
                disabled={cancelling}
                className="flex-1 rounded-xl bg-red-600 py-2.5 font-semibold text-white disabled:opacity-60"
              >
                {cancelling ? "Ho raha hai..." : "Haan, cancel karen"}
              </button>
              <button
                onClick={() => setConfirming(false)}
                disabled={cancelling}
                className="flex-1 rounded-xl bg-white py-2.5 font-semibold text-stone-700 ring-1 ring-stone-300"
              >
                Nahi
              </button>
            </div>
          </div>
        )}

        {order.status === "preparing" && (
          <p className="text-center text-sm text-stone-500">
            Order ban raha hai, is liye ab cancel nahi ho sakta. Zaroorat ho to staff se baat karen.
          </p>
        )}

        {cancelError && <p className="text-center text-sm text-red-600">{cancelError}</p>}
        {error && <p className="text-center text-sm text-amber-700">{error}</p>}

        {finished && (
          <button
            onClick={onDone}
            className="w-full rounded-2xl py-3 font-semibold text-white shadow"
            style={{ backgroundColor: color }}
          >
            Aur order karen
          </button>
        )}
      </div>
    </div>
  );
}

function Tag({ name }) {
  const t = TAGS[name];
  if (!t) return null;
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${t.cls}`}>
      {t.icon} {t.label}
    </span>
  );
}

export default function Menu() {
  const { slug, tableNumber } = useParams();
  const cartKey = `cart:${slug}`;
  const trackKey = `track:${slug}`;

  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [cart, setCart] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(cartKey));
      return saved && typeof saved === "object" && !Array.isArray(saved) ? saved : {};
    } catch {
      return {};
    }
  });
  const [query, setQuery] = useState("");
  const [activeCat, setActiveCat] = useState("");
  const [showCart, setShowCart] = useState(false);
  const [note, setNote] = useState("");
  const [placing, setPlacing] = useState(false);
  const [orderError, setOrderError] = useState("");
  const [limitMsg, setLimitMsg] = useState("");
  const [trackId, setTrackId] = useState(() => localStorage.getItem(trackKey));
  const observer = useRef(null);

  useEffect(() => {
    api
      .get(`/menu/${slug}`)
      .then(({ data }) => setData(data))
      .catch((err) => setError(err.response?.data?.message || "Menu load nahi hua"));
  }, [slug]);


  useEffect(() => {
  const key = `scanned:${slug}:${tableNumber}`;
  try {
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
  } catch {
    /* storage band ho to bhi ginti chalne den */
  }
  api.post(`/menu/${slug}/scan`).catch(() => {});
}, [slug, tableNumber]);

  useEffect(() => {
    try {
      localStorage.setItem(cartKey, JSON.stringify(cart));
    } catch {
      /* storage band ho to koi baat nahi */
    }
  }, [cart, cartKey]);

  const allItems = useMemo(() => (data ? data.menu.flatMap((c) => c.items) : []), [data]);

  const lines = useMemo(
    () =>
      allItems
        .filter((item) => item.isAvailable && cart[item._id])
        .map((item) => ({ ...item, quantity: cart[item._id] })),
    [allItems, cart]
  );
  const count = lines.reduce((sum, l) => sum + l.quantity, 0);
  const total = lines.reduce((sum, l) => sum + l.price * l.quantity, 0);

  const filteredMenu = useMemo(() => {
    if (!data) return [];
    const q = query.trim().toLowerCase();
    if (!q) return data.menu.filter((c) => c.items.length > 0);
    return data.menu
      .map((c) => ({
        ...c,
        items: c.items.filter(
          (i) => i.name.toLowerCase().includes(q) || (i.description || "").toLowerCase().includes(q)
        ),
      }))
      .filter((c) => c.items.length > 0);
  }, [data, query]);

  // Scroll karte hue category chip highlight ho
  useEffect(() => {
    if (!filteredMenu.length || query.trim()) return;
    observer.current?.disconnect();
    observer.current = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting);
        if (visible.length) setActiveCat(visible[0].target.dataset.cat);
      },
      { rootMargin: "-130px 0px -60% 0px" }
    );
    document.querySelectorAll("[data-cat]").forEach((el) => observer.current.observe(el));
    return () => observer.current?.disconnect();
  }, [filteredMenu, query]);

  const add = (id) => {
    setLimitMsg("");
    if (count >= MAX_TOTAL) {
      setLimitMsg("Ek order mein 100 se zyada items nahi ho sakte");
      return;
    }
    setCart((c) => ({ ...c, [id]: Math.min((c[id] || 0) + 1, MAX_PER_ITEM) }));
  };
  const remove = (id) => {
    setLimitMsg("");
    setCart((c) => {
      const next = { ...c, [id]: (c[id] || 0) - 1 };
      if (next[id] <= 0) delete next[id];
      return next;
    });
  };

  const placeOrder = async () => {
    setOrderError("");
    setPlacing(true);
    try {
      const { data: order } = await api.post(`/orders/${slug}`, {
        tableNumber: Number(tableNumber),
        note,
        items: lines.map((l) => ({ menuItemId: l._id, quantity: l.quantity })),
      });
      localStorage.setItem(trackKey, order.publicId);
      setTrackId(order.publicId);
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
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-2 bg-stone-50 px-6 text-center">
        <p className="text-5xl">😕</p>
        <p className="font-semibold text-stone-800">{error}</p>
        <p className="text-sm text-stone-500">QR code dobara scan karen ya staff se poochhen.</p>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="min-h-screen bg-stone-50">
        <div className="h-44 animate-pulse bg-stone-300" />
        <div className="mx-auto max-w-2xl space-y-3 p-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-24 animate-pulse rounded-2xl bg-stone-200" />
          ))}
        </div>
      </div>
    );
  }

  const { restaurant } = data;
  const color = safeColor(restaurant.themeColor);
  const closed = restaurant.isOpen === false;

  if (trackId) {
    return (
      <OrderStatus
        slug={slug}
        publicId={trackId}
        restaurant={restaurant}
        onDone={() => {
          localStorage.removeItem(trackKey);
          setTrackId(null);
        }}
      />
    );
  }

  const heroBg = restaurant.coverImage
    ? `linear-gradient(rgba(0,0,0,.45), rgba(0,0,0,.45)), url(${restaurant.coverImage}) center/cover`
    : `linear-gradient(135deg, ${color}, ${color}cc)`;

  return (
    <div className="min-h-screen bg-stone-50 pb-28">
      <header className="px-5 pb-14 pt-6 text-white" style={{ background: heroBg }}>
        <div className="mx-auto max-w-2xl">
          <div className="flex items-center justify-between gap-2">
            <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-semibold backdrop-blur">
              🪑 Table {tableNumber}
            </span>
            {restaurant.openingHours && <span className="text-xs opacity-90">🕒 {restaurant.openingHours}</span>}
          </div>
          <h1 className="mt-6 text-3xl font-extrabold tracking-tight">{restaurant.name}</h1>
          {restaurant.tagline && <p className="mt-1 text-sm opacity-90">{restaurant.tagline}</p>}
          {closed && (
  <p className="mt-3 rounded-xl bg-black/40 px-3 py-2 text-sm font-semibold">
    🔒 Cafe abhi band hai. Aap menu dekh sakte hain, lekin order nahi de sakte.
  </p>
)}

        </div>
      </header>

      <div className="mx-auto -mt-7 max-w-2xl px-4">
        <div className="flex items-center gap-2 rounded-2xl bg-white px-4 py-3 shadow-lg">
          <span>🔍</span>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Chai, burger, samosa..."
            className="w-full bg-transparent text-sm outline-none"
          />
          {query && (
            <button onClick={() => setQuery("")} className="text-sm text-stone-400">
              ✕
            </button>
          )}
        </div>
      </div>

      {!query.trim() && (
        <nav className="sticky top-0 z-10 mt-3 border-b border-stone-200 bg-stone-50/95 backdrop-blur">
          <div className="mx-auto flex max-w-2xl gap-2 overflow-x-auto px-4 py-2.5">
            {filteredMenu.map((cat) => {
              const active = activeCat === cat._id;
              return (
                <button
                  key={cat._id}
                  onClick={() =>
                    document.getElementById(`cat-${cat._id}`)?.scrollIntoView({ behavior: "smooth", block: "start" })
                  }
                  className={`whitespace-nowrap rounded-full px-4 py-1.5 text-sm font-medium transition ${
                    active ? "text-white shadow" : "bg-white text-stone-700 ring-1 ring-stone-200"
                  }`}
                  style={active ? { backgroundColor: color } : undefined}
                >
                  {cat.icon} {cat.name}
                </button>
              );
            })}
          </div>
        </nav>
      )}

      <main className="mx-auto max-w-2xl space-y-8 px-4 pt-5">
        {filteredMenu.length === 0 && (
          <div className="py-16 text-center text-stone-500">
            <p className="text-5xl">🤷</p>
            <p className="mt-2">Koi item nahi mila, kuch aur likh kar dekhen</p>
          </div>
        )}

        {filteredMenu.map((cat) => (
          <section key={cat._id} id={`cat-${cat._id}`} data-cat={cat._id} className="scroll-mt-16">
            <h2 className="mb-3 text-xl font-bold text-stone-900">
              {cat.icon} {cat.name}
            </h2>

            <div className="space-y-3">
              {cat.items.map((item) => {
                const qty = cart[item._id] || 0;
                const unavailable = !item.isAvailable;
                return (
                  <article key={item._id} className="flex gap-3 rounded-2xl bg-white p-3 shadow-sm ring-1 ring-stone-100">
                    <div className={`min-w-0 flex-1 ${unavailable ? "opacity-50" : ""}`}>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="font-semibold text-stone-900">{item.name}</h3>
                        {(item.tags || []).map((t) => (
                          <Tag key={t} name={t} />
                        ))}
                      </div>
                      {item.description && (
                        <p className="mt-1 line-clamp-2 text-sm text-stone-500">{item.description}</p>
                      )}
                      <p className="mt-2 font-bold" style={{ color }}>
                        {money(restaurant.currency, item.price)}
                      </p>
                    </div>

                    <div className="flex w-24 shrink-0 flex-col items-center gap-2">
                      <div
                        className={`flex h-20 w-20 items-center justify-center overflow-hidden rounded-2xl text-4xl ${
                          unavailable ? "opacity-50 grayscale" : ""
                        }`}
                        style={{ backgroundColor: tint(color) }}
                      >
                        {item.image ? (
                          <img src={item.image} alt={item.name} className="h-full w-full object-cover" loading="lazy" />
                        ) : (
                          item.emoji || "🍽️"
                        )}
                      </div>

                      {unavailable ? (
                        <span className="rounded-full bg-stone-200 px-3 py-1 text-xs font-medium text-stone-600">
                          Khatam
                        </span>
                      ) : qty > 0 ? (
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => remove(item._id)}
                            className="h-8 w-8 rounded-full bg-stone-100 text-lg font-bold text-stone-700 active:scale-95"
                          >
                            −
                          </button>
                          <span className="w-4 text-center text-sm font-semibold">{qty}</span>
                          <button
                            onClick={() => add(item._id)}
                            className="h-8 w-8 rounded-full text-lg font-bold text-white active:scale-95"
                            style={{ backgroundColor: color }}
                          >
                            +
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => add(item._id)}
                          className="w-full rounded-full py-1.5 text-sm font-semibold text-white active:scale-95"
                          style={{ backgroundColor: color }}
                        >
                          Add
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        ))}

        <footer className="pb-4 text-center text-xs text-stone-400">
          {restaurant.address && <p>📍 {restaurant.address}</p>}
          {restaurant.phone && <p>📞 {restaurant.phone}</p>}
        </footer>
      </main>

      {limitMsg && (
        <p className="fixed inset-x-4 bottom-24 z-20 mx-auto max-w-md rounded-xl bg-stone-900 px-4 py-2 text-center text-sm text-white">
          {limitMsg}
        </p>
      )}

      {count > 0 && !showCart && (
        <div className="fixed inset-x-0 bottom-0 z-20 p-3">
          <button
            onClick={() => setShowCart(true)}
            className="mx-auto flex w-full max-w-2xl items-center justify-between rounded-2xl px-5 py-3.5 font-semibold text-white shadow-xl active:scale-[0.99]"
            style={{ backgroundColor: color }}
          >
            <span className="flex items-center gap-2">
              <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-white/25 px-1.5 text-sm">
                {count}
              </span>
              Cart dekhen
            </span>
            <span>{money(restaurant.currency, total)}</span>
          </button>
        </div>
      )}

      {showCart && (
        <div className="fixed inset-0 z-30 flex items-end bg-black/50" onClick={() => setShowCart(false)}>
          <div
            className="mx-auto max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl bg-white p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold">Aap ka order · Table {tableNumber}</h2>
              <button onClick={() => setShowCart(false)} className="text-sm text-stone-500">
                Band karen
              </button>
            </div>

            <ul className="space-y-3">
              {lines.map((l) => (
                <li key={l._id} className="flex items-center gap-3">
                  <span
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-2xl"
                    style={{ backgroundColor: tint(color) }}
                  >
                    {l.emoji || "🍽️"}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{l.name}</p>
                    <p className="text-xs text-stone-500">
                      {money(restaurant.currency, l.price)} × {l.quantity}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button onClick={() => remove(l._id)} className="h-7 w-7 rounded-full bg-stone-100 font-bold">
                      −
                    </button>
                    <span className="w-4 text-center text-sm font-semibold">{l.quantity}</span>
                    <button onClick={() => add(l._id)} className="h-7 w-7 rounded-full bg-stone-100 font-bold">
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
              placeholder="Koi khaas hidayat? (jaise: kam cheeni, bina pyaaz)"
              className="mt-4 w-full rounded-xl border border-stone-200 p-3 text-sm outline-none focus:border-stone-400"
              rows={2}
            />

            <div className="mt-4 flex items-center justify-between border-t pt-4 text-lg font-bold">
              <span>Total</span>
              <span>{money(restaurant.currency, total)}</span>
            </div>

            {limitMsg && <p className="mt-2 text-sm text-amber-700">{limitMsg}</p>}
            {orderError && <p className="mt-2 text-sm text-red-600">{orderError}</p>}

            <button
              onClick={placeOrder}
             disabled={placing || lines.length === 0 || closed}
              className="mt-4 w-full rounded-2xl py-3.5 font-semibold text-white shadow disabled:opacity-60"
              style={{ backgroundColor: color }}
            >
             {closed ? "Cafe band hai" : placing ? "Order ja raha hai..." : "Order karen"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}