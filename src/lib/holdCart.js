const HOLD_KEY = "kasirku_held_carts_v1";

export function loadHeldCarts() {
  try {
    const raw = JSON.parse(localStorage.getItem(HOLD_KEY) || "[]");
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

export function saveHeldCarts(list) {
  try {
    localStorage.setItem(HOLD_KEY, JSON.stringify(list));
  } catch {}
  return list;
}

export function addHeldCart({ label, cart, mode }) {
  const list = loadHeldCarts();
  const entry = {
    id: `HOLD-${Date.now()}`,
    label: String(label || "").trim() || `Antrean #${list.length + 1}`,
    time: new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }),
    mode: mode || "Umum",
    cart,
  };
  return saveHeldCarts([entry, ...list]);
}

export function removeHeldCart(id) {
  const next = loadHeldCarts().filter((item) => item.id !== id);
  return saveHeldCarts(next);
}
