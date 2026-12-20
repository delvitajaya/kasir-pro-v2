import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { fetchAll, postAction, errMsg, normalize } from "../lib/api";
import { applyAction } from "../lib/actions";
import { getSavedLicense } from "../lib/license";
import { loadSettings, saveSettings } from "../lib/settings";

const Ctx = createContext(null);

const EMPTY_DATA = {
  produk: [],
  penjualan: [],
  kasbon: [],
  pembelian: [],
  keuangan: [],
  pengaturan: {},
};

const getStoreKey = (s) => {
  const acc = getSavedLicense();
  const user = String(s?.username || acc?.username || "default").trim().toLowerCase();
  return user || "default";
};

const cacheKey = (s) => `kasirku_offline_cache_${getStoreKey(s)}`;
const outboxKey = (s) => `kasirku_offline_outbox_${getStoreKey(s)}`;

function readCache(s) {
  try {
    const raw = JSON.parse(localStorage.getItem(cacheKey(s)) || "null");
    if (!raw || typeof raw !== "object") return EMPTY_DATA;
    return normalize(raw);
  } catch {
    return EMPTY_DATA;
  }
}

function writeCache(s, d) {
  try {
    localStorage.setItem(cacheKey(s), JSON.stringify(d));
  } catch {}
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
  } catch {}
}

export const DataProvider = ({ children }) => {
  const [settings, setSettingsState] = useState(loadSettings);
  const [data, setData] = useState(() => readCache(loadSettings()));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [online, setOnline] = useState(() =>
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [pending, setPending] = useState(() => readOutbox(loadSettings()).length);

  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const dataRef = useRef(data);
  dataRef.current = data;
  const syncingRef = useRef(false);
  const reqId = useRef(0);

  const refresh = useCallback(async (s = settingsRef.current) => {
    const id = ++reqId.current;
    const cached = readCache(s);
    if (cached.produk.length > 0 || cached.penjualan.length > 0) {
      setData(cached);
    }

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setLoading(false);
      setError("");
      return;
    }

    setLoading(true);
    try {
      let d = await fetchAll(s);
      if (id !== reqId.current) return;

      // Terapkan ulang antrean transaksi offline yang belum sempat terkirim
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

      if (d.pengaturan && Object.keys(d.pengaturan).length > 0) {
        setSettingsState((prev) => {
          const merged = { ...prev, ...d.pengaturan };
          if (
            merged.namaToko !== prev.namaToko ||
            merged.alamatToko !== prev.alamatToko ||
            merged.pesanPenutup !== prev.pesanPenutup
          ) {
            saveSettings(merged);
            return merged;
          }
          return prev;
        });
      }
      setError("");
    } catch (e) {
      if (id !== reqId.current) return;
      const fallback = readCache(s);
      if (fallback.produk.length > 0 || fallback.penjualan.length > 0) {
        setData(fallback);
        setError("");
      } else {
        setError(errMsg(e));
        toast.error("Gagal memuat data: " + errMsg(e));
      }
    } finally {
      if (id === reqId.current) setLoading(false);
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
      while (true) {
        const list = readOutbox(s);
        if (!list.length) break;
        const job = list[0];
        await postAction(s, job.action, job.payload, job.extra || {});
        const remaining = readOutbox(s).filter((x) => x.id !== job.id);
        writeOutbox(s, remaining);
        setPending(remaining.length);
      }
      toast.success("Semua transaksi offline berhasil disinkronkan ke Cloud!");
      await refresh(s);
    } catch {
      setPending(readOutbox(s).length);
    } finally {
      syncingRef.current = false;
    }
  }, [refresh]);

  useEffect(() => {
    refresh(settings).then(() => flushOutbox(settings));
  }, [settings.apiUrl, settings.demo, settings.username]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const handleOnline = () => {
      setOnline(true);
      toast.info("Koneksi internet kembali aktif, menyinkronkan data...");
      flushOutbox(settingsRef.current);
    };
    const handleOffline = () => {
      setOnline(false);
      toast.warning("Mode Offline aktif — transaksi tetap tersimpan aman di perangkat.");
    };
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [flushOutbox]);

  const setSettings = (s) => {
    saveSettings(s);
    setSettingsState(s);
  };

  const act = async (action, payload, extra = {}) => {
    if (settings.demo) {
      const res = await postAction(settings, action, payload, extra);
      await refresh();
      return res;
    }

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
    <Ctx.Provider
      value={{
        settings,
        setSettings,
        ...data,
        loading,
        error,
        refresh,
        act,
        pending,
        online,
        flushOutbox,
      }}
    >
      {children}
    </Ctx.Provider>
  );
};

export const useData = () => useContext(Ctx);
