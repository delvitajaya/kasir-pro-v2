const PIN_KEY = "kasir_rvsn_owner_pin";
const MODE_KEY = "kasir_rvsn_cashier_mode";

export function getOwnerPin() {
  return localStorage.getItem(PIN_KEY) || "";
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
  return isKasirLocked() || localStorage.getItem(MODE_KEY) === "1";
}

export function setCashierMode(active) {
  if (active) {
    localStorage.setItem(MODE_KEY, "1");
  } else {
    localStorage.removeItem(MODE_KEY);
  }
  window.dispatchEvent(new Event("kasir_owner_lock_changed"));
}

// Login memakai password Kasir: tidak bisa pindah ke Owner di perangkat ini
export function isKasirLocked() {
  return localStorage.getItem("kasir_locked") === "1";
}

export function setKasirLocked(active) {
  if (active) localStorage.setItem("kasir_locked", "1");
  else localStorage.removeItem("kasir_locked");
  window.dispatchEvent(new Event("kasir_owner_lock_changed"));
}
