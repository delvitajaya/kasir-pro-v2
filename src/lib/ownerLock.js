const PIN_KEY = "kasir_rvsn_owner_pin";
const MODE_KEY = "kasir_rvsn_cashier_mode";

export function getOwnerPin() {
  return localStorage.getItem(PIN_KEY) || "0000";
}

export function setOwnerPin(pin) {
  const clean = String(pin || "").trim();
  if (!clean) {
    localStorage.removeItem(PIN_KEY);
    localStorage.removeItem(MODE_KEY);
  } else {
    localStorage.setItem(PIN_KEY, clean);
  }
  window.dispatchEvent(new Event("kasir_owner_lock_changed"));
}

export function isCashierMode() {
  return localStorage.getItem(MODE_KEY) === "1";
}

export function setCashierMode(active) {
  if (active) {
    if (!localStorage.getItem(PIN_KEY)) {
      localStorage.setItem(PIN_KEY, "0000");
    }
    localStorage.setItem(MODE_KEY, "1");
  } else {
    localStorage.removeItem(MODE_KEY);
  }
  window.dispatchEvent(new Event("kasir_owner_lock_changed"));
}
