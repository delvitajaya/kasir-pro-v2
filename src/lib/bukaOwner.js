import { postAction } from "./api";
import { getOwnerPin, setOwnerPin, setCashierMode, isKasirLocked } from "./ownerLock";

// Pindah ke Mode Owner: PIN diperiksa server; cadangan PIN perangkat hanya saat offline
export async function bukaModeOwner(pin, settings) {
  if (isKasirLocked()) throw new Error("Perangkat ini login sebagai Kasir. Logout, lalu login sebagai Owner.");
  const clean = String(pin || "").trim();
  if (clean.length < 4) throw new Error("PIN minimal 4 angka.");
  let offline = settings?.username === "demo_kasirku" || navigator.onLine === false;
  if (!offline) {
    try {
      const res = await postAction(settings, "verifyOwnerPin", { pin: clean });
      if (!res?.valid) throw new Error(res?.message || "PIN Owner salah!");
    } catch (err) {
      if (!(err instanceof TypeError)) throw err;
      offline = true;
    }
  }
  if (offline && clean !== getOwnerPin()) throw new Error("PIN Owner salah!");
  setOwnerPin(clean);
  setCashierMode(false);
}
