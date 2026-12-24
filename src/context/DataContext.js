import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { fetchAll, postBatchSync, errMsg, normalize } from "../lib/api";
import { applyAction } from "../lib/actions";
import { getSavedLicense } from "../lib/license";
import { loadSettings, saveSettings } from "../lib/settings";

const Ctx = createContext(null);

const EMPTY_DATA = {
  produk: [], penjualan: [], kasbon: [], pembelian: [], keuangan: [], pengaturan: {},
};

const DEMO_PRODUCTS = [
  { barcode: "8991001001", namaProduk: "Oli Mesin MPX-1 0.8L", nomorPart: "08232-2MA-K0LZ1", kategori: "Oli & Pelumas", tipeMobil: "Universal", hargaModal: 42000, hargaJual: 52000, hargaBengkel: 48000, stok: 24 },
  { barcode: "8991001002", namaProduk: "Kampas Rem Depan Avanza / Xenia", nomorPart: "04465-BZ010", kategori: "Sistem Rem (Kampas, Piringan, Minyak Rem)", tipeMobil: "Avanza, Xenia, Rush, Terios", hargaModal: 115000, hargaJual: 155000, hargaBengkel: 140000, stok: 12 },
  { barcode: "8991001003", namaProduk: "Filter Oli Toyota / Daihatsu", nomorPart: "15601-BZ010", kategori: "Filter (Oli, Udara, Kabin, Solar)", tipeMobil: "Avanza, Xenia, Innova, Calya, Sigra", hargaModal: 25000, hargaJual: 38000, hargaBengkel: 32000, stok: 30 },
  { barcode: "8991001004", namaProduk: "Busi Denso Iridium Power", nomorPart: "IK20", kategori: "Mesin & Pengapian (Busi, Belt, Koil)", tipeMobil: "Universal", hargaModal: 78000, hargaJual: 105000, hargaBengkel: 95000, stok: 4 },
  { barcode: "8991001005", namaProduk: "Air Radiator Coolant 1L", nomorPart: "08889-80090", kategori: "Sistem Pendingin (Radiator, Coolant, Selang)", tipeMobil: "Universal", hargaModal: 28000, hargaJual: 40000, hargaBengkel: 35000, stok: 18 },
  { barcode: "8991001006", namaProduk: "Wiper Blade Frameless 20 Inch", nomorPart: "WP-20F", kategori: "Aksesoris & Wiper", tipeMobil: "Avanza, Innova, Ertiga, Xpander", hargaModal: 30000, hargaJual: 45000, hargaBengkel: 40000, stok: 15 },
];

const getStoreKey = (s) => {
  const acc = getSavedLicense();
  return String(s?.username || acc?.username || "default").trim().toLowerCase() || "default";
};

const cacheKey = (s) => `kasirku_offline_cache_${getStoreKey(s)}`;
const outboxKey = (s) => `kasirku_offline_outbox_${getStoreKey(s)}`;

function readCache(s) {
  const isDemo = getStoreKey(s) === "demo_kasirku";
  try {
    const raw = JSON.parse(localStorage.getItem(cacheKey(s)) || "null");
    if (raw && typeof raw === "object") {
      const norm = normalize(raw);
      if (isDemo && norm.produk.length === 0) {
        return { ...norm, produk: DEMO_PRODUCTS };
      }
      return norm;
    }
  } catch {}
  return isDemo ? { ...EMPTY_DATA, produk: DEMO_PRODUCTS } : EMPTY_DATA;
}

function writeCache(s, d) {
  try { localStorage.setItem(cacheKey(s), JSON.stringify(d)); } catch {}
}

function readOutbox(s) {
  try {
    const raw = JSON.parse(localStorage.getItem(outboxKey(s)) || "[]");
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

function writeOutbox(s, list) {
  try {
    localStorage.setItem(outboxKey(s), JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}

export const DataProvider = ({ children }) => {
  const [settings, setSettingsState] = useState(loadSettings);
  const [data, setData] = useState(() => readCache(loadSettings()));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [online, setOnline] = useState(() => (typeof navigator !== "undefined" ? navigator.onLine : true));
  const [pending, setPending] = useState(() => readOutbox(loadSettings()).length);

  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const dataRef = useRef(data);
  dataRef.current = data;
  const syncingRef = useRef(false);
  const reqId = useRef(0);

  const refresh = useCallback(async (s = settingsRef.current, silent = false) => {
    const id = ++reqId.current;
    if (getStoreKey(s) === "demo_kasirku") {
      const demoData = readCache(s);
      setData(demoData);
      writeCache(s, demoData);
      setLoading(false);
      setError("");
      return;
    }

    const cached = readCache(s);
    if (!silent && (cached.produk.length > 0 || cached.penjualan.length > 0)) {
      setData(cached);
    }

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setLoading(false);
      setError("");
      return;
    }

    if (!silent) setLoading(true);
    try {
      let d = await fetchAll(s);
      if (id !== reqId.current) return;

      const pendingJobs = readOutbox(s);
      if (pendingJobs.length > 0) {
        let mergedData = structuredClone(d);
        for (const job of pendingJobs) {
          mergedData = normalize(applyAction(mergedData, job.action, job.payload));
        }
        d = mergedData;
      }

      setData(d);
      writeCache(s, d);
      setError("");
    } catch (e) {
      if (id !== reqId.current || silent) return;
      const fallback = readCache(s);
      if (fallback.produk.length > 0 || fallback.penjualan.length > 0) {
        setData(fallback);
      } else {
        setError(errMsg(e));
      }
    } finally {
      if (id === reqId.current && !silent) setLoading(false);
    }
  }, []);

  const flushOutbox = useCallback(async (s = settingsRef.current) => {
    if (getStoreKey(s) === "demo_kasirku") {
      writeOutbox(s, []);
      setPending(0);
      return;
    }
    if (syncingRef.current) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) return;

    const currentQueue = readOutbox(s);
    if (!currentQueue.length) {
      setPending(0);
      return;
    }

    syncingRef.current = true;
    try {
      const batch = currentQueue.slice(0, 50);
      const res = await postBatchSync(s, batch);
      const syncedSet = new Set(res.syncedIds || batch.map((b) => b.id));

      const remaining = readOutbox(s).filter((x) => !syncedSet.has(x.id));
      writeOutbox(s, remaining);
      setPending(remaining.length);

      // Tidak ada yang diterima server: berhenti, jangan mengulang tanpa henti
      if (remaining.length > 0 && !batch.some((b) => syncedSet.has(b.id))) {
        toast.warning(`${remaining.length} data belum diterima server. Login sebagai Owner lalu sinkronkan.`);
        return;
      }

      if (remaining.length > 0) {
        syncingRef.current = false;
        return flushOutbox(s);
      }

      toast.success("Data berhasil disinkronkan ke Cloud!");
      await refresh(s, true);
    } catch (e) {
      const msg = errMsg(e);
      if (msg.toLowerCase().includes("sesi") || msg.toLowerCase().includes("login")) {
        toast.warning("Sesi habis — antrean offline tetap aman & akan tersinkron setelah login ulang.");
      }
      setPending(readOutbox(s).length);
    } finally {
      syncingRef.current = false;
    }
  }, [refresh]);

  useEffect(() => {
    refresh(settings).then(() => flushOutbox(settings));
  }, [settings.apiUrl, settings.username]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const interval = setInterval(() => {
      if (document.visibilityState === "visible" && navigator.onLine && !syncingRef.current) {
        if (readOutbox(settingsRef.current).length > 0) {
          flushOutbox(settingsRef.current);
        } else {
          refresh(settingsRef.current, true);
        }
      }
    }, 20000);
    return () => clearInterval(interval);
  }, [refresh, flushOutbox]);

  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === cacheKey(settingsRef.current) && e.newValue) {
        try { setData(normalize(JSON.parse(e.newValue))); } catch {}
      }
      if (e.key === outboxKey(settingsRef.current)) {
        setPending(readOutbox(settingsRef.current).length);
      }
    };
    const handleOnline = () => {
      setOnline(true);
      toast.info("Internet aktif — menyinkronkan data...");
      flushOutbox(settingsRef.current);
    };
    const handleOffline = () => {
      setOnline(false);
      toast.warning("Mode Offline aktif — transaksi disimpan lokal.");
    };

    window.addEventListener("storage", onStorage);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [flushOutbox]);

  useEffect(() => {
    if (typeof navigator !== "undefined" && navigator.storage?.persist) {
      navigator.storage.persist().catch(() => {});
    }

    const handleBeforeUnload = (e) => {
      if (readOutbox(settingsRef.current).length > 0) {
        e.preventDefault();
        e.returnValue = "Masih ada transaksi offline yang belum tersinkron ke Cloud.";
        return e.returnValue;
      }
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, []);

  const setSettings = (s) => {
    saveSettings(s);
    setSettingsState(s);
  };

  const act = async (action, payload, extra = {}) => {
    const isDemoStore = getStoreKey(settings) === "demo_kasirku";

    // Simpan ke antrean kirim DULU. Kalau gagal, batalkan sebelum layar & stok berubah.
    let nextQueue = [];
    if (!isDemoStore) {
      const job = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        action,
        payload,
        extra,
        createdAt: Date.now(),
      };
      nextQueue = [...readOutbox(settings), job];
      if (!writeOutbox(settings, nextQueue)) {
        throw new Error("Penyimpanan perangkat penuh atau diblokir, data BELUM tersimpan. Jangan tutup halaman ini.");
      }
    }

    const next = normalize(applyAction(structuredClone(dataRef.current), action, payload));
    reqId.current++;
    setLoading(false);
    setData(next);
    writeCache(settings, next);

    if (isDemoStore) {
      return { status: "success" };
    }
    setPending(nextQueue.length);

    if (typeof navigator === "undefined" || navigator.onLine) {
      flushOutbox(settings);
    }
    return { status: "success" };
  };

  return (
    <Ctx.Provider value={{ settings, setSettings, ...data, loading, error, refresh, act, pending, online, flushOutbox }}>
      {children}
    </Ctx.Provider>
  );
};

export const useData = () => useContext(Ctx);
