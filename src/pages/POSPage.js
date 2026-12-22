import { isCashierMode } from "../lib/ownerLock";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  ScanLine,
  Search,
  ShoppingCart,
  ChevronUp,
  Car,
  Settings2,
  Vault,
  Tag,
  Store,
  Trash2,
  Wifi,
  WifiOff,
  Lock,
  CheckCircle2,
  PauseCircle,
  PlayCircle,
  Clock,
  Plus,
} from "lucide-react";
import { Input } from "../components/ui/input";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "../components/ui/sheet";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "../components/ui/dialog";
import { useData } from "../context/DataContext";
import { useIsDesktop } from "../hooks/useIsDesktop";
import { rupiah, slug, tipeList, cocokMobil, priceOf, addDaysISO } from "../lib/format";
import { errMsg } from "../lib/api";
import { beep } from "../lib/beep";
import { openCashDrawer } from "../lib/receipt";
import { loadHeldCarts, addHeldCart, removeHeldCart } from "../lib/holdCart";
import BarcodeScanner from "../components/BarcodeScanner";
import ReceiptModal from "../components/ReceiptModal";
import CartList from "../components/pos/CartList";
import PaymentPanel from "../components/pos/PaymentPanel";
import CloseShiftModal from "../components/pos/CloseShiftModal";
import { loadCategories, getSecondPriceLabel } from "../lib/categories";
import CategoryManagerDialog from "../components/CategoryManagerDialog";

const EMPTY_PAY = { metode: "Tunai", uang: 0, nama: "", hp: "", dp: 0, tempo: "" };

const buildSale = (cart, total, pay, mode) => {
  const now = new Date();
  const id =
    "TRX-" +
    now.toISOString().replace(/\D/g, "").slice(2, 14) +
    Math.floor(Math.random() * 90 + 10);
  const items = cart.map((i) => ({
    barcode: i.barcode,
    namaProduk: i.namaProduk,
    qty: i.qty,
    hargaModal: i.hargaModal,
    hargaJual: i.hargaJual,
    subtotal: i.qty * i.hargaJual,
  }));
  const kasbon = pay.metode === "Kasbon";
  const tunai = pay.metode === "Tunai";
  return {
    idTransaksi: id,
    tanggal: now.toISOString(),
    items,
    total,
    totalModal: items.reduce((a, i) => a + i.hargaModal * i.qty, 0),
    labaKotor: items.reduce((a, i) => a + (i.hargaJual - i.hargaModal) * i.qty, 0),
    metodeBayar: pay.metode,
    jenisHarga: mode,
    uangDiterima: tunai ? pay.uang : kasbon ? pay.dp : total,
    kembalian: tunai ? pay.uang - total : 0,
    namaPelanggan: pay.nama.trim(),
    noHp: pay.hp.trim(),
    dp: kasbon ? pay.dp : 0,
    sisaKasbon: kasbon ? total - pay.dp : 0,
    idKasbon: kasbon ? id.replace("TRX", "KSB") : "",
    jatuhTempo: kasbon ? pay.tempo || addDaysISO(14) : "",
  };
};

export default function POSPage() {
  const {
    produk,
    penjualan = [],
    keuangan = [],
    settings,
    act,
    loading,
    online = true,
    pending = 0,
  } = useData();
  const [locked, setLocked] = useState(() => isCashierMode());
  const searchInputRef = useRef(null);
  const isOtomotif = (settings?.jenisUsaha || "otomotif") === "otomotif";
  const secondPriceLabel = getSecondPriceLabel(settings?.jenisUsaha);

  useEffect(() => {
    const sync = () => setLocked(isCashierMode());
    window.addEventListener("kasir_owner_lock_changed", sync);
    return () => window.removeEventListener("kasir_owner_lock_changed", sync);
  }, []);

  const todayStats = useMemo(() => {
    const todayStr = new Date().toISOString().slice(0, 10);
    const todaySales = (penjualan || []).filter(
      (s) => String(s.tanggal || "").slice(0, 10) === todayStr
    );
    const omzet = todaySales.reduce((sum, s) => sum + (Number(s.total) || 0), 0);
    const itemsSold = todaySales.reduce(
      (sum, s) =>
        sum +
        (Array.isArray(s.items)
          ? s.items.reduce((a, it) => a + (Number(it.qty) || 0), 0)
          : 0),
      0
    );
    return { omzet, trx: todaySales.length, items: itemsSold };
  }, [penjualan]);

  const desktop = useIsDesktop();
  const [q, setQ] = useState("");
  const [kat, setKat] = useState("Semua");
  const [mobil, setMobil] = useState("Semua");
  const [mode, setModeState] = useState("Umum");
  const [cart, setCart] = useState([]);
  const [pay, setPay] = useState(EMPTY_PAY);
  const [scan, setScan] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [saving, setSaving] = useState(false);
  const [sale, setSale] = useState(null);
  const [catOpen, setCatOpen] = useState(false);
  const [shiftOpen, setShiftOpen] = useState(false);
  const [holdOpen, setHoldOpen] = useState(false);
  const [heldCarts, setHeldCarts] = useState(() => loadHeldCarts());
  const [categories, setCategories] = useState(() => loadCategories(produk));
  const [activeIdx, setActiveIdx] = useState(0);

  const total = cart.reduce((a, i) => a + i.qty * i.hargaJual, 0);
  const totalUmum = cart.reduce((a, i) => a + i.qty * priceOf(i, "Umum"), 0);
  const totalGrosir = cart.reduce((a, i) => a + i.qty * priceOf(i, "Bengkel"), 0);
  const count = cart.reduce((a, i) => a + i.qty, 0);

  const mobilList = useMemo(() => {
    if (!isOtomotif) return ["Semua"];
    const set = new Set(
      produk
        .flatMap((p) => tipeList(p.tipeMobil))
        .filter((t) => t.toLowerCase() !== "universal")
    );
    return ["Semua", ...Array.from(set).sort()];
  }, [produk, isOtomotif]);

  const suggestions = useMemo(() => {
    const s = q.toLowerCase().trim();
    if (!s) return [];
    const sClean = s.replace(/[\s-]/g, "");
    return produk
      .filter(
        (p) =>
          (kat === "Semua" || p.kategori === kat) &&
          (!isOtomotif || cocokMobil(p, mobil)) &&
          (p.namaProduk.toLowerCase().includes(s) ||
            p.barcode.includes(s) ||
            (isOtomotif && p.tipeMobil.toLowerCase().includes(s)) ||
            (isOtomotif &&
              p.nomorPart.toLowerCase().replace(/[\s-]/g, "").includes(sClean)))
      )
      .slice(0, 8);
  }, [produk, q, kat, mobil, isOtomotif]);

  useEffect(() => {
    setActiveIdx(0);
  }, [q, kat, mobil]);

  const setMode = (m) => {
    setModeState(m);
    setCart((c) => c.map((i) => ({ ...i, hargaJual: priceOf(i, m) })));
  };

  const add = (p) => {
    setCart((prev) => {
      const cur = prev.find((i) => i.barcode === p.barcode);
      if ((cur?.qty || 0) + 1 > p.stok) {
        toast.error(`Stok ${p.namaProduk} tidak cukup (sisa ${p.stok})`);
        return prev;
      }
      return cur
        ? prev.map((i) => (i.barcode === p.barcode ? { ...i, qty: i.qty + 1 } : i))
        : [...prev, { ...p, hargaUmum: p.hargaJual, hargaJual: priceOf(p, mode), qty: 1 }];
    });
  };

  const pickFromAutocomplete = (p) => {
    beep();
    add(p);
    toast.success(`${p.namaProduk} ditambahkan`, { duration: 1000 });
    setQ("");
    setActiveIdx(0);
    setTimeout(() => searchInputRef.current?.focus(), 20);
  };

  const setQty = (barcode, qty) => {
    const p = produk.find((x) => x.barcode === barcode);
    if (p && qty > p.stok) return toast.error(`Stok tidak cukup (sisa ${p.stok})`);
    setCart(
      qty <= 0
        ? cart.filter((i) => i.barcode !== barcode)
        : cart.map((i) => (i.barcode === barcode ? { ...i, qty } : i))
    );
  };

  const setPrice = (barcode, newPrice) => {
    setCart((prev) =>
      prev.map((i) =>
        i.barcode === barcode ? { ...i, hargaJual: Math.max(0, Number(newPrice) || 0) } : i
      )
    );
  };

  const remove = (barcode) => setCart(cart.filter((i) => i.barcode !== barcode));

  const handleHoldCurrentCart = () => {
    if (!cart.length) return toast.warning("Keranjang masih kosong");
    const defaultName = pay.nama.trim() || `Antrean #${heldCarts.length + 1}`;
    const label = window.prompt("Beri nama / tanda antrean pembeli:", defaultName);
    if (label === null) return;
    const updated = addHeldCart({ label, cart, mode });
    setHeldCarts(updated);
    setCart([]);
    setPay(EMPTY_PAY);
    setModeState("Umum");
    setSheet(false);
    toast.success(`Nota "${label || defaultName}" ditahan sementara`);
  };

  const handleRecallCart = (heldItem) => {
    if (cart.length > 0) {
      const autoSaved = addHeldCart({
        label: pay.nama.trim() || `Antrean #${heldCarts.length + 1}`,
        cart,
        mode,
      });
      setHeldCarts(autoSaved);
    }
    setCart(heldItem.cart || []);
    setModeState(heldItem.mode || "Umum");
    setPay({ ...EMPTY_PAY, nama: heldItem.label || "" });
    const afterRemove = removeHeldCart(heldItem.id);
    setHeldCarts(afterRemove);
    setHoldOpen(false);
    toast.success(`Nota "${heldItem.label}" dipanggil kembali ke keranjang`);
  };

  const handleDeleteHeldCart = (id) => {
    setHeldCarts(removeHeldCart(id));
    toast.info("Antrean tertahan dihapus");
  };

  const byBarcode = (code) => {
    const p = produk.find((x) => x.barcode === String(code).trim());
    if (!p) return toast.error(`Barcode ${code} belum terdaftar di Master Produk`);
    add(p);
    toast.success(`${p.namaProduk} ditambahkan`, { duration: 1200 });
  };

  const focusToPayment = () => {
    if (!cart.length) return;
    if (!desktop) setSheet(true);
    setTimeout(() => {
      const cashEl = document.querySelector('[data-testid="cash-received-input"]');
      if (cashEl) {
        cashEl.focus();
        cashEl.select();
      } else {
        document.querySelector('[data-testid="checkout-submit-button"]')?.focus();
      }
    }, 60);
  };

  const onSearchKeyDown = (e) => {
    if (!suggestions.length) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIdx((i) => (i + 1) % suggestions.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIdx((i) => (i - 1 + suggestions.length) % suggestions.length);
    } else if (e.key === "Escape") {
      setQ("");
    }
  };

  const onSearchEnter = (e) => {
    e.preventDefault();
    const trimmed = q.trim();
    if (!trimmed) {
      if (cart.length > 0) {
        focusToPayment();
        toast.info("Lanjut pembayaran — masukkan nominal uang diterima");
      }
      return;
    }
    const exactMatch = produk.find((x) => x.barcode === trimmed);
    if (exactMatch) {
      beep();
      byBarcode(trimmed);
      setQ("");
    } else if (suggestions.length > 0) {
      pickFromAutocomplete(suggestions[activeIdx] || suggestions[0]);
    } else {
      toast.error(`Produk "${trimmed}" tidak ditemukan`);
    }
  };

  const triggerDrawer = async () => {
    try {
      const via = await openCashDrawer();
      toast.success(`Laci kasir terbuka (${via})`);
    } catch (e) {
      toast.error(errMsg(e));
    }
  };

  const newTrx = () => {
    setSale(null);
    setCart([]);
    setPay(EMPTY_PAY);
    setModeState("Umum");
    setTimeout(() => searchInputRef.current?.focus(), 60);
  };

  const scanRef = useRef({
    byBarcode,
    scan,
    sheet,
    sale,
    triggerDrawer,
    newTrx,
    focusToPayment,
    cartLen: cart.length,
    q,
  });
  scanRef.current = {
    byBarcode,
    scan,
    sheet,
    sale,
    triggerDrawer,
    newTrx,
    focusToPayment,
    cartLen: cart.length,
    q,
  };

  useEffect(() => {
    let buffer = "";
    let lastTime = 0;

    const onKeyDown = (e) => {
      const {
        byBarcode: handleScan,
        scan: modalScan,
        sale: modalSale,
        triggerDrawer: openDrawer,
        newTrx: resetTrx,
        focusToPayment: goPay,
        cartLen,
        q: searchQuery,
      } = scanRef.current;

      if (e.key === "F2") { e.preventDefault(); searchInputRef.current?.focus(); searchInputRef.current?.select(); return; }
      if (e.key === "F4") { e.preventDefault(); const el = document.querySelector('[data-testid="cash-received-input"]'); el?.focus(); el?.select(); return; }
      if (e.key === "F7") { e.preventDefault(); document.querySelector('[data-testid="cash-quick-exact"]')?.click(); return; }
      if (e.key === "F8") { e.preventDefault(); document.querySelector('[data-testid="checkout-submit-button"]')?.click(); return; }
      if (e.key === "F9") { e.preventDefault(); openDrawer(); return; }
      if ((e.key === "Escape" || e.key === "Enter") && modalSale) { e.preventDefault(); resetTrx(); return; }
      if (modalScan || modalSale) return;

      const tag = (e.target?.tagName || "").toLowerCase();
      const isInput = tag === "input" || tag === "textarea" || tag === "select";
      const isSearchBox = e.target === searchInputRef.current;
      const now = Date.now();
      if (now - lastTime > 80) buffer = "";
      lastTime = now;

      if (e.key === "Enter") {
        if (buffer.length >= 4) {
          e.preventDefault();
          e.stopPropagation();
          const code = buffer;
          buffer = "";
          if (isSearchBox) setQ("");
          else if (isInput && e.target.value?.endsWith(code)) {
            const nativeSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set;
            const cleanedVal = e.target.value.slice(0, -code.length);
            if (nativeSetter) nativeSetter.call(e.target, cleanedVal);
            else e.target.value = cleanedVal;
            e.target.dispatchEvent(new Event("input", { bubbles: true }));
          }
          beep();
          handleScan(code);
          return;
        }
        buffer = "";
        if (!isInput && cartLen > 0 && !searchQuery.trim()) {
          e.preventDefault();
          goPay();
          toast.info("Lanjut pembayaran — masukkan nominal uang diterima");
        }
        return;
      }
      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) buffer += e.key;
    };

    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, []);

  const checkout = async () => {
    if (!cart.length) return toast.error("Keranjang kosong");
    if (pay.metode === "Tunai" && (!pay.uang || pay.uang <= 0))
      return toast.warning("Masukkan nominal uang yang diterima terlebih dahulu!");
    if (pay.metode === "Tunai" && pay.uang < total)
      return toast.error("Uang diterima kurang dari total belanja");
    if (pay.metode === "Kasbon" && !pay.nama.trim())
      return toast.error("Nama Pelanggan wajib diisi untuk Kasbon");
    if (pay.metode === "Kasbon" && pay.dp > total)
      return toast.error("DP tidak boleh melebihi total");

    const data = buildSale(cart, total, pay, mode);
    setSaving(true);
    try {
      await act("createSale", data);
      toast.success("Transaksi berhasil disimpan");
      setSheet(false);
      setSale(data);
      if (pay.metode === "Tunai" || (pay.metode === "Kasbon" && Number(pay.dp) > 0)) {
        openCashDrawer().catch(() => {});
      }
    } catch (e) {
      toast.error("Gagal menyimpan transaksi: " + errMsg(e));
    } finally {
      setSaving(false);
    }
  };

  const priceAndPaymentPanel = (
    <div className="space-y-4">
      <div className="rounded-2xl border border-blue-200 bg-gradient-to-br from-slate-900 to-blue-950 p-4 text-white shadow-sm">
        <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-blue-300">
          <span>Total Tagihan ({count} Item)</span>
          <span className="rounded bg-blue-500/20 px-2 py-0.5 text-[10px] text-blue-200">
            {mode === "Umum" ? "Harga Umum" : secondPriceLabel}
          </span>
        </div>
        <p className="mt-1 font-mono-code text-3xl font-extrabold tracking-tight text-white">
          {rupiah(total)}
        </p>
      </div>

      <div className="space-y-1.5">
        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
          Jenis Harga &amp; Simulasi Total
        </p>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            data-testid="price-mode-umum"
            onClick={() => setMode("Umum")}
            className={`btn-press flex flex-col items-start rounded-xl border-2 p-2.5 text-left transition-all ${
              mode === "Umum" ? "border-blue-600 bg-blue-50/60 shadow-2xs" : "border-slate-200 bg-white hover:border-slate-300"
            }`}
          >
            <span className="flex items-center gap-1.5 text-[11px] font-extrabold text-slate-800">
              <Tag className="h-3.5 w-3.5 text-blue-600" /> Harga Umum
            </span>
            <span className="mt-1 font-mono-code text-sm font-extrabold text-slate-900">
              {rupiah(totalUmum)}
            </span>
          </button>
          <button
            type="button"
            data-testid="price-mode-bengkel"
            onClick={() => setMode("Bengkel")}
            className={`btn-press flex flex-col items-start rounded-xl border-2 p-2.5 text-left transition-all ${
              mode === "Bengkel" ? "border-amber-500 bg-amber-50/70 shadow-2xs" : "border-slate-200 bg-white hover:border-slate-300"
            }`}
          >
            <span className="flex items-center gap-1.5 text-[11px] font-extrabold text-slate-800">
              <Store className="h-3.5 w-3.5 text-amber-600" /> {secondPriceLabel}
            </span>
            <span className="mt-1 font-mono-code text-sm font-extrabold text-slate-900">
              {rupiah(totalGrosir)}
            </span>
          </button>
        </div>
      </div>

      <PaymentPanel total={total} pay={pay} setPay={setPay} onSubmit={checkout} saving={saving} disabled={!cart.length} />
    </div>
  );

  return (
    <div className="lg:grid lg:grid-cols-[1fr_410px]">
      <section className="px-4 pt-4 pb-28 lg:px-7 lg:pt-6 lg:pb-8">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 shadow-2xs">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-extrabold ${online ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>
              {online ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
              {online ? (pending > 0 ? `Sync (${pending})` : "Cloud Online") : `Offline (${pending})`}
            </span>
            <span className="hidden items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1 font-bold text-blue-700 sm:inline-flex">
              <CheckCircle2 className="h-3.5 w-3.5" /> Scan-First Ready
            </span>
            {locked && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 font-extrabold text-amber-800">
                <Lock className="h-3 w-3" /> Mode Kasir
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {heldCarts.length > 0 && (
              <button type="button" onClick={() => setHoldOpen(true)} className="btn-press inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-extrabold text-amber-800 hover:bg-amber-100">
                <Clock className="h-3.5 w-3.5 text-amber-600" /> Antrean ({heldCarts.length})
              </button>
            )}
            <button type="button" onClick={() => setShiftOpen(true)} className="btn-press inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-extrabold text-white shadow-2xs hover:bg-rose-700">
              <Lock className="h-3.5 w-3.5" /> Tutup Shift
            </button>
          </div>
        </div>

        {!locked && (
          <div className="mb-4 grid grid-cols-3 gap-2.5">
            <div className="card-modern px-3.5 py-2.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Omzet Hari Ini</p>
              <p className="mt-0.5 truncate font-mono-code text-sm font-extrabold text-blue-700 sm:text-base">{rupiah(todayStats.omzet)}</p>
            </div>
            <div className="card-modern px-3.5 py-2.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Transaksi</p>
              <p className="mt-0.5 font-mono-code text-sm font-extrabold text-slate-900 sm:text-base">{todayStats.trx} <span className="font-sans text-[11px] font-semibold text-slate-400">nota</span></p>
            </div>
            <div className="card-modern px-3.5 py-2.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Terjual</p>
              <p className="mt-0.5 font-mono-code text-sm font-extrabold text-slate-900 sm:text-base">{todayStats.items} <span className="font-sans text-[11px] font-semibold text-slate-400">item</span></p>
            </div>
          </div>
        )}

        {/* SCAN BAR + AUTOCOMPLETE DROPDOWN */}
        <div className="relative flex gap-2">
          <form onSubmit={onSearchEnter} className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              ref={searchInputRef}
              autoFocus
              data-testid="pos-search-input"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={onSearchKeyDown}
              className="h-12 rounded-xl border-blue-200 bg-white pl-10 text-sm font-medium shadow-xs focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
              placeholder="Scan barcode atau ketik nama produk / no. part (F2)..."
            />

            {q.trim().length > 0 && (
              <div className="absolute inset-x-0 top-[52px] z-40 max-h-80 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl">
                {suggestions.length > 0 ? (
                  suggestions.map((p, idx) => {
                    const inCartQty = cart.find((i) => i.barcode === p.barcode)?.qty || 0;
                    const active = idx === activeIdx;
                    return (
                      <button
                        key={p.barcode}
                        type="button"
                        onMouseEnter={() => setActiveIdx(idx)}
                        onClick={() => pickFromAutocomplete(p)}
                        className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                          active ? "bg-blue-50 text-blue-950" : "hover:bg-slate-50"
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-extrabold text-slate-900">
                            {p.namaProduk}
                            {inCartQty > 0 && (
                              <span className="ml-2 rounded-full bg-blue-600 px-2 py-0.5 font-mono-code text-[10px] font-bold text-white">
                                Di keranjang: {inCartQty}
                              </span>
                            )}
                          </p>
                          <p className="truncate text-[11px] font-medium text-slate-500">
                            {p.barcode}
                            {p.kategori ? ` · ${p.kategori}` : ""}
                            {isOtomotif && p.tipeMobil ? ` · ${p.tipeMobil}` : ""}
                            {` · Stok: ${p.stok}`}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <span className="font-mono-code text-sm font-extrabold text-blue-700">
                            {rupiah(priceOf(p, mode))}
                          </span>
                          <span className="grid h-7 w-7 place-items-center rounded-lg bg-blue-600 text-white">
                            <Plus className="h-4 w-4" />
                          </span>
                        </div>
                      </button>
                    );
                  })
                ) : (
                  <p className="py-6 text-center text-xs font-medium text-slate-500">
                    Produk &ldquo;{q.trim()}&rdquo; tidak ditemukan.
                  </p>
                )}
              </div>
            )}
          </form>

          <button type="button" onClick={triggerDrawer} title="Buka Laci Kasir (F9)" className="btn-press hidden h-12 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-extrabold text-slate-700 shadow-2xs hover:bg-slate-50 lg:flex">
            <Vault className="h-4 w-4 text-blue-600" /> Laci
          </button>
          <button type="button" data-testid="pos-scan-button" onClick={() => setScan(true)} className="btn-press flex h-12 items-center gap-2 rounded-xl bg-slate-900 px-4 text-sm font-bold text-white shadow-sm hover:bg-slate-800">
            <ScanLine className="h-5 w-5 text-blue-400" /><span className="hidden sm:inline">Scan</span>
          </button>
        </div>

        {/* FILTER CEPAT KATEGORI & MOBIL (UNTUK MEMPERSEMPIT AUTOCOMPLETE) */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {["Semua", ...categories].map((k) => (
            <button key={k} type="button" data-testid={`category-filter-${slug(k)}`} onClick={() => setKat(k)} className={`btn-press rounded-full border px-3 py-1 text-[11px] font-bold transition-all ${kat === k ? "border-blue-600 bg-blue-600 text-white shadow-2xs" : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900"}`}>{k}</button>
          ))}
          <button type="button" onClick={() => setCatOpen(true)} className="btn-press inline-flex items-center gap-1 rounded-full border border-dashed border-blue-400 bg-blue-50/70 px-3 py-1 text-[11px] font-bold text-blue-700 hover:bg-blue-100">
            <Settings2 className="h-3 w-3" /> Kategori
          </button>
        </div>

        {isOtomotif && mobilList.length > 1 && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <Car className="h-3.5 w-3.5 shrink-0 text-blue-600" />
            {mobilList.map((m) => (
              <button key={m} type="button" data-testid={`vehicle-filter-${slug(m)}`} onClick={() => setMobil(m)} className={`btn-press rounded-full border px-2.5 py-0.5 text-[11px] font-bold transition-all ${mobil === m ? "border-slate-900 bg-slate-900 text-white" : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"}`}>{m === "Semua" ? "Semua Tipe" : m}</button>
            ))}
          </div>
        )}

        {/* AREA KERANJANG UTAMA (SCAN-FIRST) */}
        <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900">
              <ShoppingCart className="h-5 w-5 text-blue-600" />
              <span>Daftar Belanja</span>
              <span className="rounded-full bg-blue-50 px-2 py-0.5 font-mono-code text-xs font-extrabold text-blue-700">
                {count}
              </span>
            </h2>
            {cart.length > 0 && (
              <div className="flex items-center gap-2">
                <button type="button" onClick={handleHoldCurrentCart} className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1 text-xs font-extrabold text-amber-700 hover:bg-amber-100">
                  <PauseCircle className="h-3.5 w-3.5" /> Tahan
                </button>
                <button type="button" onClick={() => setCart([])} className="inline-flex items-center gap-1 text-xs font-bold text-slate-400 hover:text-rose-600">
                  <Trash2 className="h-3.5 w-3.5" /> Hapus
                </button>
              </div>
            )}
          </div>

          {cart.length > 0 ? (
            <CartList cart={cart} setQty={setQty} setPrice={setPrice} remove={remove} />
          ) : (
            <div className="py-16 text-center">
              <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-slate-100 text-slate-400">
                <ScanLine className="h-7 w-7" />
              </div>
              <p className="mt-3 text-sm font-extrabold text-slate-700">
                Siap Memindai Barang
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {loading
                  ? "Memuat database produk..."
                  : `${produk.length} produk siap dicari — scan barcode atau ketik di kolom atas.`}
              </p>
              <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-[11px] font-semibold text-slate-500">
                F2 Cari · F4 Uang · F7 Uang Pas · F8 Bayar · F9 Laci
              </p>
            </div>
          )}
        </div>
      </section>

      {desktop ? (
        <aside data-testid="cart-panel" className="sticky top-0 h-screen overflow-y-auto border-l border-slate-200 bg-white p-5 shadow-xs">
          {priceAndPaymentPanel}
        </aside>
      ) : (
        <>
          <button type="button" data-testid="mobile-cart-bar" onClick={() => setSheet(true)} className="btn-press fixed inset-x-3 bottom-[74px] z-30 flex items-center justify-between rounded-2xl bg-blue-600 px-4 py-3.5 text-white shadow-lg shadow-blue-900/25">
            <span className="flex items-center gap-2 text-sm font-extrabold"><ShoppingCart className="h-5 w-5" /><span>{count} item dipilih</span></span>
            <span className="flex items-center gap-1 font-mono-code text-base font-extrabold">{rupiah(total)} <ChevronUp className="h-4 w-4" /></span>
          </button>
          <Sheet open={sheet} onOpenChange={setSheet}>
            <SheetContent side="bottom" data-testid="cart-sheet" className="max-h-[90vh] overflow-y-auto rounded-t-3xl">
              <SheetHeader>
                <SheetTitle className="text-left font-extrabold">Pembayaran ({count} item)</SheetTitle>
              </SheetHeader>
              <div className="mt-3">{priceAndPaymentPanel}</div>
            </SheetContent>
          </Sheet>
        </>
      )}

      <Dialog open={holdOpen} onOpenChange={setHoldOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto rounded-3xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-extrabold">Daftar Antrean Nota Tertahan</DialogTitle>
            <DialogDescription className="text-xs">Klik Panggil untuk melanjutkan transaksi pembeli.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2.5">
            {heldCarts.map((h) => {
              const sub = (h.cart || []).reduce((a, it) => a + it.qty * it.hargaJual, 0);
              return (
                <div key={h.id} className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-extrabold text-slate-900">{h.label}</p>
                    <p className="text-xs text-slate-500">
                      Pukul {h.time} · {h.cart?.length || 0} jenis · <b className="font-mono-code text-blue-700">{rupiah(sub)}</b>
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button type="button" onClick={() => handleRecallCart(h)} className="btn-press inline-flex items-center gap-1 rounded-xl bg-blue-600 px-3 py-2 text-xs font-extrabold text-white hover:bg-blue-700">
                      <PlayCircle className="h-3.5 w-3.5" /> Panggil
                    </button>
                    <button type="button" onClick={() => handleDeleteHeldCart(h.id)} className="rounded-xl border border-slate-200 bg-white p-2 text-rose-600 hover:bg-rose-50">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
            {!heldCarts.length && <p className="py-6 text-center text-xs text-slate-500">Tidak ada nota yang ditahan.</p>}
          </div>
        </DialogContent>
      </Dialog>

      <BarcodeScanner open={scan} onOpenChange={setScan} onResult={byBarcode} title="Scan Barcode Produk" allowContinuous />
      <ReceiptModal sale={sale} onClose={newTrx} />
      <CloseShiftModal open={shiftOpen} onOpenChange={setShiftOpen} penjualan={penjualan} keuangan={keuangan} onSave={(entry) => act("createFinance", entry)} />
      <CategoryManagerDialog open={catOpen} onOpenChange={setCatOpen} produk={produk} onChanged={(next) => { setCategories(next); if (kat !== "Semua" && !next.includes(kat)) setKat("Semua"); }} />
    </div>
  );
}
