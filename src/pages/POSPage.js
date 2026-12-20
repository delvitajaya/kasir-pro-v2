import { isCashierMode } from "../lib/ownerLock";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { ScanLine, Search, ShoppingCart, ChevronUp, Car, Settings2, Vault, Tag, Store } from "lucide-react";
import { Input } from "../components/ui/input";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "../components/ui/sheet";
import { useData } from "../context/DataContext";
import { useIsDesktop } from "../hooks/useIsDesktop";
import { rupiah, slug, tipeList, cocokMobil, priceOf, addDaysISO } from "../lib/format";
import { errMsg } from "../lib/api";
import { beep } from "../lib/beep";
import { openCashDrawer } from "../lib/receipt";
import BarcodeScanner from "../components/BarcodeScanner";
import ReceiptModal from "../components/ReceiptModal";
import ProductTile from "../components/pos/ProductTile";
import CartList from "../components/pos/CartList";
import PaymentPanel from "../components/pos/PaymentPanel";
import { loadCategories } from "../lib/categories";
import CategoryManagerDialog from "../components/CategoryManagerDialog";

const EMPTY_PAY = { metode: "Tunai", uang: 0, nama: "", hp: "", dp: 0, tempo: "" };

const buildSale = (cart, total, pay, mode) => {
  const now = new Date();
  const id = "TRX-" + now.toISOString().replace(/\D/g, "").slice(2, 14) + Math.floor(Math.random() * 90 + 10);
  const items = cart.map((i) => ({ barcode: i.barcode, namaProduk: i.namaProduk, qty: i.qty, hargaModal: i.hargaModal, hargaJual: i.hargaJual, subtotal: i.qty * i.hargaJual }));
  const kasbon = pay.metode === "Kasbon";
  const tunai = pay.metode === "Tunai";
  return {
    idTransaksi: id, tanggal: now.toISOString(), items, total,
    totalModal: items.reduce((a, i) => a + i.hargaModal * i.qty, 0),
    labaKotor: items.reduce((a, i) => a + (i.hargaJual - i.hargaModal) * i.qty, 0),
    metodeBayar: pay.metode,
    jenisHarga: mode,
    uangDiterima: tunai ? pay.uang : kasbon ? pay.dp : total,
    kembalian: tunai ? pay.uang - total : 0,
    namaPelanggan: pay.nama.trim(), noHp: pay.hp.trim(),
    dp: kasbon ? pay.dp : 0, sisaKasbon: kasbon ? total - pay.dp : 0,
    idKasbon: kasbon ? id.replace("TRX", "KSB") : "",
    jatuhTempo: kasbon ? pay.tempo || addDaysISO(14) : "",
  };
};

export default function POSPage() {
  const { produk, penjualan = [], act, loading } = useData();
  const locked = isCashierMode();
  const searchInputRef = useRef(null);

  const todayStats = useMemo(() => {
    const todayStr = new Date().toISOString().slice(0, 10);
    const todaySales = (penjualan || []).filter((s) => String(s.tanggal || "").slice(0, 10) === todayStr);
    const omzet = todaySales.reduce((sum, s) => sum + (Number(s.total) || 0), 0);
    const itemsSold = todaySales.reduce(
      (sum, s) => sum + (Array.isArray(s.items) ? s.items.reduce((a, it) => a + (Number(it.qty) || 0), 0) : 0),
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
  const [categories, setCategories] = useState(() => loadCategories(produk));

  const total = cart.reduce((a, i) => a + i.qty * i.hargaJual, 0);
  const totalUmum = cart.reduce((a, i) => a + i.qty * priceOf(i, "Umum"), 0);
  const totalGrosir = cart.reduce((a, i) => a + i.qty * priceOf(i, "Bengkel"), 0);
  const count = cart.reduce((a, i) => a + i.qty, 0);
  const mobilList = useMemo(() => {
    const set = new Set(produk.flatMap((p) => tipeList(p.tipeMobil)).filter((t) => t.toLowerCase() !== "universal"));
    return ["Semua", ...Array.from(set).sort()];
  }, [produk]);

  const list = useMemo(() => {
    const s = q.toLowerCase().trim();
    return produk.filter((p) => (kat === "Semua" || p.kategori === kat) && cocokMobil(p, mobil) &&
      (!s || p.namaProduk.toLowerCase().includes(s) || p.barcode.includes(s) || p.tipeMobil.toLowerCase().includes(s) || p.nomorPart.toLowerCase().replace(/[\s-]/g, "").includes(s.replace(/[\s-]/g, ""))));
  }, [produk, q, kat, mobil]);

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

  const setQty = (barcode, qty) => {
    const p = produk.find((x) => x.barcode === barcode);
    if (p && qty > p.stok) return toast.error(`Stok tidak cukup (sisa ${p.stok})`);
    setCart(qty <= 0 ? cart.filter((i) => i.barcode !== barcode) : cart.map((i) => (i.barcode === barcode ? { ...i, qty } : i)));
  };

  const setPrice = (barcode, newPrice) => {
    setCart((prev) => prev.map((i) => (i.barcode === barcode ? { ...i, hargaJual: Math.max(0, Number(newPrice) || 0) } : i)));
  };

  const remove = (barcode) => setCart(cart.filter((i) => i.barcode !== barcode));

  const byBarcode = (code) => {
    const p = produk.find((x) => x.barcode === String(code).trim());
    if (!p) return toast.error(`Barcode ${code} belum terdaftar di Master Produk`);
    add(p);
    toast.success(`${p.namaProduk} ditambahkan`, { duration: 1200 });
  };

  const onSearchEnter = (e) => {
    e.preventDefault();
    if (produk.some((x) => x.barcode === q.trim())) { beep(); byBarcode(q); setQ(""); }
    else if (list.length === 1) { add(list[0]); setQ(""); }
  };

  const triggerDrawer = async () => {
    try {
      const via = await openCashDrawer();
      toast.success(`Laci kasir terbuka (${via})`);
    } catch (e) {
      toast.error(errMsg(e));
    }
  };
  const newTrx = () => { setSale(null); setCart([]); setPay(EMPTY_PAY); setModeState("Umum"); };

  const scanRef = useRef({ byBarcode, scan, sheet, sale, triggerDrawer, newTrx });
  scanRef.current = { byBarcode, scan, sheet, sale, triggerDrawer, newTrx };

  useEffect(() => {
    let buffer = "";
    let lastTime = 0;

    const onKeyDown = (e) => {
      const { byBarcode: handleScan, scan: modalScan, sale: modalSale, triggerDrawer: openDrawer, newTrx: resetTrx } = scanRef.current;

      if (e.key === "F2") {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
        return;
      }
      if (e.key === "F4") {
        e.preventDefault();
        const el = document.querySelector('[data-testid="cash-received-input"]');
        el?.focus();
        el?.select();
        return;
      }
      if (e.key === "F7") {
        e.preventDefault();
        document.querySelector('[data-testid="cash-quick-exact"]')?.click();
        return;
      }
      if (e.key === "F8") {
        e.preventDefault();
        document.querySelector('[data-testid="checkout-submit-button"]')?.click();
        return;
      }
      if (e.key === "F9") {
        e.preventDefault();
        openDrawer();
        return;
      }
      if (e.key === "Escape" && modalSale) {
        e.preventDefault();
        resetTrx();
        return;
      }

      if (modalScan || modalSale) return;

      const tag = (e.target?.tagName || "").toLowerCase();
      const isInput = tag === "input" || tag === "textarea" || tag === "select";
      const now = Date.now();

      if (now - lastTime > 80) buffer = "";
      lastTime = now;

      if (e.key === "Enter") {
        if (buffer.length >= 4) {
          e.preventDefault();
          const code = buffer;
          buffer = "";
          if (isInput && e.target.value?.endsWith(code)) {
            e.target.value = e.target.value.slice(0, -code.length);
            e.target.dispatchEvent(new Event("input", { bubbles: true }));
          }
          beep();
          handleScan(code);
        }
        buffer = "";
        return;
      }

      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        buffer += e.key;
      }
    };

    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, []);
  const checkout = async () => {
    if (!cart.length) return toast.error("Keranjang kosong");
    if (pay.metode === "Tunai" && pay.uang < total) return toast.error("Uang diterima kurang dari total belanja");
    if (pay.metode === "Kasbon" && !pay.nama.trim()) return toast.error("Nama Pelanggan wajib diisi untuk Kasbon");
    if (pay.metode === "Kasbon" && pay.dp > total) return toast.error("DP tidak boleh melebihi total");
    const data = buildSale(cart, total, pay, mode);
    setSaving(true);
    try {
      await act("createSale", data);
      toast.success("Transaksi berhasil disimpan");
      setSheet(false);
      setSale(data);
    } catch (e) {
      toast.error("Gagal menyimpan transaksi: " + errMsg(e));
    } finally {
      setSaving(false);
    }
  };

  const cartPanel = (
    <div className="space-y-4">
      <CartList cart={cart} setQty={setQty} setPrice={setPrice} remove={remove} />

      <div className="space-y-1.5">
        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
          Pilih Jenis Harga &amp; Bandingkan Total
        </p>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            data-testid="price-mode-umum"
            onClick={() => setMode("Umum")}
            style={
              mode === "Umum"
                ? { backgroundColor: "#ffffff", color: "#0f172a", borderColor: "#be185d" }
                : { backgroundColor: "#f8fafc", color: "#0f172a", borderColor: "#cbd5e1" }
            }
            className="flex flex-col items-start rounded-xl border-2 p-2.5 text-left transition-all shadow-xs"
          >
            <span
              style={{ color: "#0f172a" }}
              className="flex items-center gap-1 text-[11px] font-extrabold"
            >
              <Tag className="h-3 w-3 text-emerald-600" /> Harga Umum
            </span>
            <span
              style={{ color: "#0f172a" }}
              className="mt-1 font-mono text-sm font-extrabold"
            >
              {rupiah(totalUmum)}
            </span>
          </button>

          <button
            type="button"
            data-testid="price-mode-bengkel"
            onClick={() => setMode("Bengkel")}
            style={
              mode === "Bengkel"
                ? { backgroundColor: "#ffffff", color: "#0f172a", borderColor: "#be185d" }
                : { backgroundColor: "#f8fafc", color: "#0f172a", borderColor: "#cbd5e1" }
            }
            className="flex flex-col items-start rounded-xl border-2 p-2.5 text-left transition-all shadow-xs"
          >
            <span
              style={{ color: "#0f172a" }}
              className="flex items-center gap-1 text-[11px] font-extrabold"
            >
              <Store className="h-3 w-3 text-blue-600" /> Harga Grosir
            </span>
            <span
              style={{ color: "#0f172a" }}
              className="mt-1 font-mono text-sm font-extrabold"
            >
              {rupiah(totalGrosir)}
            </span>
          </button>
        </div>
      </div>

      <PaymentPanel total={total} pay={pay} setPay={setPay} onSubmit={checkout} saving={saving} disabled={!cart.length} />
    </div>
  );
  return (
    <div className="lg:grid lg:grid-cols-[1fr_400px]">
      <section className="px-4 pt-4 lg:px-8 lg:pt-8 pb-28 lg:pb-8">
        <div className="mb-4 hidden lg:block">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-700">Halaman Kasir</p>
          <h1 className="text-4xl font-extrabold tracking-tight">Siap melayani pembeli.</h1>
        </div>

        {!locked && (
          <div className="mb-3 grid grid-cols-3 gap-2">
            <div className="rounded-2xl border border-pink-200/80 bg-white/90 px-3 py-2.5 shadow-2xs">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Omzet Hari Ini</p>
              <p className="mt-0.5 truncate font-mono text-sm font-extrabold text-emerald-700 sm:text-base">{rupiah(todayStats.omzet)}</p>
            </div>
            <div className="rounded-2xl border border-pink-200/80 bg-white/90 px-3 py-2.5 shadow-2xs">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Transaksi</p>
              <p className="mt-0.5 font-mono text-sm font-extrabold text-slate-900 sm:text-base">{todayStats.trx} <span className="font-sans text-[11px] font-semibold text-slate-500">nota</span></p>
            </div>
            <div className="rounded-2xl border border-pink-200/80 bg-white/90 px-3 py-2.5 shadow-2xs">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Terjual</p>
              <p className="mt-0.5 font-mono text-sm font-extrabold text-slate-900 sm:text-base">{todayStats.items} <span className="font-sans text-[11px] font-semibold text-slate-500">item</span></p>
            </div>
          </div>
        )}

        <div className="flex gap-2">
          <form onSubmit={onSearchEnter} className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input ref={searchInputRef} data-testid="pos-search-input" value={q} onChange={(e) => setQ(e.target.value)} className="h-12 rounded-xl bg-white pl-9" placeholder="Cari nama produk / kode / barcode (F2)..." />
          </form>
          <button type="button" onClick={triggerDrawer} title="Buka Laci Kasir (F9)" className="hidden h-12 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-extrabold text-slate-800 hover:bg-slate-100 lg:flex">
            <Vault className="h-4 w-4 text-emerald-700" /> Laci (F9)
          </button>
          <button data-testid="pos-scan-button" onClick={() => setScan(true)} className="flex h-12 items-center gap-2 rounded-xl bg-slate-900 px-4 font-bold text-white hover:bg-slate-800 active:scale-95 transition-transform">
            <ScanLine className="h-5 w-5" /> <span className="hidden sm:inline">Scan</span>
          </button>
        </div>

        <div className="mt-2 hidden flex-wrap items-center gap-2 text-[11px] font-semibold text-slate-500 lg:flex">
          <span className="rounded bg-slate-200/80 px-1.5 py-0.5 font-mono font-bold text-slate-700">F2</span> Cari/Barcode
          <span>·</span>
          <span className="rounded bg-slate-200/80 px-1.5 py-0.5 font-mono font-bold text-slate-700">F4</span> Uang Diterima
          <span>·</span>
          <span className="rounded bg-slate-200/80 px-1.5 py-0.5 font-mono font-bold text-slate-700">F7</span> Uang Pas
          <span>·</span>
          <span className="rounded bg-slate-200/80 px-1.5 py-0.5 font-mono font-bold text-slate-700">F8</span> Simpan Bayar
          <span>·</span>
          <span className="rounded bg-slate-200/80 px-1.5 py-0.5 font-mono font-bold text-slate-700">F9</span> Buka Laci
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {["Semua", ...categories].map((k) => (
            <button
              key={k}
              data-testid={`category-filter-${slug(k)}`}
              onClick={() => setKat(k)}
              className={`rounded-full border px-3 py-1.5 text-xs font-bold transition-colors ${
                kat === k ? "border-slate-900 bg-slate-900 text-white" : "bg-white text-slate-600 hover:border-slate-400"
              }`}
            >
              {k}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setCatOpen(true)}
            className="inline-flex items-center gap-1 rounded-full border border-dashed border-emerald-500 bg-emerald-50/70 px-3 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100"
          >
            <Settings2 className="h-3.5 w-3.5" /> Atur Kategori
          </button>
        </div>

        {mobilList.length > 1 && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <Car className="h-4 w-4 shrink-0 text-blue-600" />
            {mobilList.map((m) => (
              <button key={m} data-testid={`vehicle-filter-${slug(m)}`} onClick={() => setMobil(m)}
                className={`rounded-full border px-3 py-1.5 text-xs font-bold transition-colors ${mobil === m ? "border-blue-600 bg-blue-600 text-white" : "bg-white text-slate-600 hover:border-blue-400"}`}>{m === "Semua" ? "Semua Mobil" : m}</button>
            ))}
          </div>
        )}

        <div data-testid="pos-product-grid" className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
          {list.map((p) => <ProductTile key={p.barcode} p={p} mode={mode} inCart={cart.find((i) => i.barcode === p.barcode)?.qty} onAdd={add} />)}
        </div>
        {!list.length && (
          <p data-testid="pos-empty-state" className="py-16 text-center text-sm text-slate-500">
            {loading ? "Memuat produk..." : produk.length ? "Produk tidak ditemukan." : "Belum ada produk. Tambahkan di halaman Produk atau aktifkan Mode Demo di Pengaturan."}
          </p>
        )}
      </section>

      {desktop ? (
        <aside data-testid="cart-panel" className="vice-dark-panel sticky top-0 h-screen overflow-y-auto border-l p-6">
          <h2 className="mb-2 flex items-center gap-2 text-lg font-extrabold"><ShoppingCart className="h-5 w-5" /> Keranjang <span className="text-slate-400">({count})</span></h2>
          {cartPanel}
        </aside>
      ) : (
        <>
          <button data-testid="mobile-cart-bar" onClick={() => setSheet(true)} className="fixed inset-x-3 bottom-[72px] z-30 flex items-center justify-between rounded-2xl bg-emerald-600 px-4 py-3 text-white shadow-lg shadow-emerald-900/20 active:scale-[.99]">
            <span className="flex items-center gap-2 font-bold"><ShoppingCart className="h-5 w-5" /> {count} item</span>
            <span className="flex items-center gap-1 font-mono text-lg font-extrabold">{rupiah(total)} <ChevronUp className="h-4 w-4" /></span>
          </button>
          <Sheet open={sheet} onOpenChange={setSheet}>
            <SheetContent side="bottom" data-testid="cart-sheet" className="max-h-[90vh] overflow-y-auto rounded-t-3xl">
              <SheetHeader><SheetTitle className="text-left font-extrabold">Keranjang ({count})</SheetTitle></SheetHeader>
              <div className="mt-2">{cartPanel}</div>
            </SheetContent>
          </Sheet>
        </>
      )}

      <BarcodeScanner open={scan} onOpenChange={setScan} onResult={byBarcode} title="Scan Barcode Produk" allowContinuous />
      <ReceiptModal sale={sale} onClose={newTrx} />
      <CategoryManagerDialog
        open={catOpen}
        onOpenChange={setCatOpen}
        produk={produk}
        onChanged={(next) => {
          setCategories(next);
          if (kat !== "Semua" && !next.includes(kat)) setKat("Semua");
        }}
      />
    </div>
  );
}
