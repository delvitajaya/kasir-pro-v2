import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { fetchAll, postAction, errMsg, normalize } from "../lib/api";
import { applyAction } from "../lib/actions";
import { loadSettings, saveSettings } from "../lib/settings";

const Ctx = createContext(null);

export const DataProvider = ({ children }) => {
  const [settings, setSettingsState] = useState(loadSettings);
  const [data, setData] = useState({ produk: [], penjualan: [], kasbon: [], pembelian: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const reqId = useRef(0);
  const refresh = useCallback(async (s = settings) => {
    const id = ++reqId.current;
    setLoading(true);
    try {
      const d = await fetchAll(s);
      if (id !== reqId.current) return;
      setData(d);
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
      setError(errMsg(e));
      toast.error("Gagal memuat data: " + errMsg(e));
    } finally {
      if (id === reqId.current) setLoading(false);
    }
  }, [settings]);

  useEffect(() => { refresh(settings); }, [settings.apiUrl, settings.demo]); // eslint-disable-line react-hooks/exhaustive-deps

  const setSettings = (s) => {
    saveSettings(s);
    setSettingsState(s);
  };

  const dataRef = useRef(data);
  dataRef.current = data;
  const queue = useRef(Promise.resolve());
  const dirty = useRef(false);
  const [pending, setPending] = useState(0);

  useEffect(() => {
    if (pending === 0 && dirty.current) {
      dirty.current = false;
      refresh();
    }
  }, [pending]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!pending) return undefined;
    const warn = (e) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [pending]);

  const enqueue = (action, payload, extra) => {
    dirty.current = true;
    setPending((n) => n + 1);
    queue.current = queue.current.then(async () => {
      try {
        await postAction(settings, action, payload, extra);
      } catch (e) {
        toast.error(`Gagal sinkron ke Google Sheets (${action}): ${errMsg(e)}`, {
          duration: 20000,
          action: { label: "Coba Lagi", onClick: () => enqueue(action, payload, extra) },
        });
      } finally {
        setPending((n) => n - 1);
      }
    });
  };

  const act = async (action, payload, extra) => {
    if (settings.demo) {
      const res = await postAction(settings, action, payload, extra);
      await refresh();
      return res;
    }
    const next = normalize(applyAction(structuredClone(dataRef.current), action, payload));
    reqId.current++;
    setLoading(false);
    setData(next);
    enqueue(action, payload, extra);
    return { status: "success" };
  };

  return <Ctx.Provider value={{ settings, setSettings, ...data, loading, error, refresh, act, pending }}>{children}</Ctx.Provider>;
};

export const useData = () => useContext(Ctx);
