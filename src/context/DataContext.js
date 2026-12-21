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

const getStoreKey = (s) => {
  const acc = getSavedLicense();
  return String(s?.username || acc?.username || "default").trim().toLowerCase() || "default";
};

const cacheKey = (s) => `kasirku_offline_cache_${getStoreKey(s)}`;
const outboxKey = (s) => `kasirku_offline_outbox_${getStoreKey(s)}`;

function readCache(s) {
  try {
    const raw = JSON.parse(localStorage.getItem(cacheKey(s)) || "null");
    return raw && typeof raw === "object" ? normalize(raw) : EMPTY_DATA;
  } catch {
    return EMPTY_DATA;
  }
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
  try { localStorage.setItem(outboxKey(s), JSON.stringify(list)); } catch {}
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
    if (syncingRef.current) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) return;

    const currentQueue = readOutbox(s);
    if (!currentQueue.length) {
      setPending(0);
      return;
    }

    syncingRef.current = true;
    try {
      const batch = currentQueue.slice(0, 50); // Kirim sekaligus maksimal 50 transaksi per batch
      const res = await postBatchSync(s, batch);
      const syncedSet = new Set(res.syncedIds || batch.map((b) => b.id));
      
      const remaining = readOutbox(s).filter((x) => !syncedSet.has(x.id));
      writeOutbox(s, remaining);
      setPending(remaining.length);

      if (remaining.length > 0) {
        syncingRef.current = false;
        return flushOutbox(s);
      }

      toast.success("Data berhasil disinkronkan ke Cloud!");
      await refresh(s, true);
    } catch {
      setPending(readOutbox(s).length);
    } finally {
      syncingRef.current = false;
    }
  }, [refresh]);

  useEffect(() => {
    refresh(settings).then(() => flushOutbox(settings));
  }, [settings.apiUrl, settings.username]); // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-Polling tiap 20 detik untuk sinkronisasi Multi-Device Real-Time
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

  // Sinkronisasi instan antar-tab di browser yang sama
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

  const setSettings = (s) => {
    saveSettings(s);
    setSettingsState(s);
  };

  const act = async (action, payload, extra = {}) => {
    const next = normalize(applyAction(structuredClone(dataRef.current), action, payload));
    reqId.current++;
    setLoading(false);
    setData(next);
    writeCache(settings, next);

    const job = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      action,
      payload,
      extra,
      createdAt: Date.now(),
    };
    const nextQueue = [...readOutbox(settings), job];
    writeOutbox(settings, nextQueue);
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
