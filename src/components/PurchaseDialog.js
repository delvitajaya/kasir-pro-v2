import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Loader2, PackagePlus, ScanLine, Search, Trash2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "./ui/dialog";
import { Input } from "./ui/input";
import { Button } from "./ui/button";
import { Checkbox } from "./ui/checkbox";
import { useData } from "../context/DataContext";
import { errMsg } from "../lib/api";
import { beep } from "../lib/beep";
import { rupiah } from "../lib/format";
import BarcodeScanner from "./BarcodeScanner";

const EMPTY = { namaSupplier: "", noHpSupplier: "", noFaktur: "", updateModal: true };
const norm = (s) => String(s).toLowerCase().replace(/[\s-]/g, "");

export default function PurchaseDialog({ open, onOpenChange }) {
  const { produk, pembelian, act, settings } = useData();
  const isOtomotif = (settings?.jenisUsaha || "otomotif") === "otomotif";
  const [f, setF] = useState(EMPTY);
  const [lines, setLines] = useState([]);
  const [q, setQ] = useState("");
  const [scan, setScan] = useState(false);
  const [saving, setSaving] = useState(false);
  const suppliers = [...new Set(pembelian.map((b) => b.namaSupplier).filter((x) => x && x !== "-"))];

  const hits = useMemo(() => {
    const s = norm(q);
    if (!s) return [];
    return produk.filter((p) => norm(p.namaProduk).includes(s) || p.barcode.includes(s) || norm(p.nomorPart).includes(s)).slice(0, 6);
  }, [produk, q]);

  const addLine = (p) => {
    setLines((ls) => (ls.some((l) => l.barcode === p.barcode)
      ? ls.map((l) => (l.barcode === p.barcode ? { ...l, qty: l.qty + 1 } : l))
      : [...ls, { barcode: p.barcode, namaProduk: p.namaProduk, nomorPart: p.nomorPart, stok: p.stok, qty: 1, hargaBeli: p.hargaModal }]));
    setQ("");
  };
  const byCode = (code) => {
    const p = produk.find((x) => x.barcode === String(code).trim());
    if (!p) return toast.error(`Barcode ${code} belum terdaftar. Tambahkan dulu di Master Produk.`);
    addLine(p);
  };
  const upd = (barcode, patch) => setLines((ls) => ls.map((l) => (l.barcode === barcode ? { ...l, ...patch } : l)));
  const total = lines.reduce((a, l) => a + l.qty * l.hargaBeli, 0);
  const pickSupplier = (nama) => {
    const last = pembelian.slice().reverse().find((b) => b.namaSupplier === nama);
    setF({ ...f, namaSupplier: nama, noHpSupplier: f.noHpSupplier || last?.noHpSupplier || "" });
  };

  const submit = async () => {
    if (!f.namaSupplier.trim()) return toast.error("Nama supplier wajib diisi");
    if (!lines.length) return toast.error("Tambahkan minimal 1 barang");
    if (lines.some((l) => l.qty <= 0 || l.hargaBeli < 0)) return toast.error("Qty harus > 0 dan harga beli tidak negatif");
    const now = new Date();
    const data = {
      idPembelian: "BLI-" + now.toISOString().replace(/\D/g, "").slice(2, 14) + Math.floor(Math.random() * 90 + 10),
      tanggal: now.toISOString(), namaSupplier: f.namaSupplier.trim(), noHpSupplier: f.noHpSupplier.trim(), noFaktur: f.noFaktur.trim(),
      items: lines.map((l) => ({ barcode: l.barcode, namaProduk: l.namaProduk, qty: l.qty, hargaBeli: l.hargaBeli, subtotal: l.qty * l.hargaBeli })),
      total, updateModal: f.updateModal,
    };
    setSaving(true);
    try {
      await act("createPurchase", data);
      toast.success(`Barang masuk tercatat, stok ${lines.length} produk bertambah`);
      setF(EMPTY); setLines([]);
      onOpenChange(false);
    } catch (e) {
      toast.error("Gagal mencatat barang masuk: " + errMsg(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-testid="purchase-dialog" className="max-h-[94vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-extrabold"><PackagePlus className="h-5 w-5 text-emerald-700" /> Barang Masuk dari Supplier</DialogTitle>
          <DialogDescription>Stok otomatis bertambah dan riwayat kulakan tercatat.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <Input data-testid="purchase-supplier-input" list="supplier-list" className="h-11" placeholder="Nama supplier (wajib)" value={f.namaSupplier} onChange={(e) => pickSupplier(e.target.value)} />
          <Input data-testid="purchase-supplier-phone-input" inputMode="tel" className="h-11" placeholder="No HP supplier" value={f.noHpSupplier} onChange={(e) => setF({ ...f, noHpSupplier: e.target.value })} />
          <Input data-testid="purchase-invoice-input" className="h-11" placeholder="No faktur/nota (opsional)" value={f.noFaktur} onChange={(e) => setF({ ...f, noFaktur: e.target.value })} />
          <datalist id="supplier-list">{suppliers.map((s) => <option key={s} value={s} />)}</datalist>
        </div>
        <div className="relative">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input data-testid="purchase-product-search" className="h-11 pl-9" placeholder={isOtomotif ? "Cari nama / no. part / barcode lalu pilih" : "Cari nama / barcode lalu pilih"} value={q} onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (hits[0]) { beep(); addLine(hits[0]); } } }} />
            </div>
            <Button type="button" data-testid="purchase-scan-button" variant="secondary" className="h-11 font-bold" onClick={() => setScan(true)}><ScanLine className="mr-1.5 h-4 w-4" /> Scan</Button>
          </div>
          {hits.length > 0 && (
            <ul className="absolute inset-x-0 top-12 z-10 max-h-60 overflow-y-auto rounded-xl border bg-white shadow-lg">
              {hits.map((p) => (
                <li key={p.barcode}>
                  <button type="button" data-testid={`purchase-hit-${p.barcode}`} onClick={() => addLine(p)} className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-emerald-50">
                    <span className="min-w-0 truncate font-semibold">{p.namaProduk} {p.nomorPart && <span className="font-mono text-xs text-slate-500">#{p.nomorPart}</span>}</span>
                    <span className="shrink-0 text-xs text-slate-500">stok {p.stok}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <ul data-testid="purchase-lines" className="divide-y rounded-xl border">
          {lines.map((l) => (
            <li key={l.barcode} data-testid={`purchase-line-${l.barcode}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 p-3 sm:grid-cols-[minmax(0,1fr)_auto_auto_auto]">
              <div className="min-w-0">
                <p className="truncate text-sm font-bold">{l.namaProduk}</p>
                <p className="text-xs text-slate-500">Stok {l.stok} → <b className="text-emerald-700">{l.stok + l.qty}</b></p>
              </div>
              <label className="text-[10px] font-bold uppercase text-slate-500">Qty<Input data-testid={`purchase-qty-${l.barcode}`} type="number" min="1" className="h-10 w-20 font-mono" value={l.qty} onChange={(e) => upd(l.barcode, { qty: Number(e.target.value) || 0 })} /></label>
              <label className="text-[10px] font-bold uppercase text-slate-500">Harga Beli<Input data-testid={`purchase-cost-${l.barcode}`} type="number" min="0" className="h-10 w-32 font-mono" value={l.hargaBeli} onChange={(e) => upd(l.barcode, { hargaBeli: Number(e.target.value) || 0 })} /></label>
              <button type="button" data-testid={`purchase-remove-${l.barcode}`} onClick={() => setLines((ls) => ls.filter((x) => x.barcode !== l.barcode))} className="grid h-10 w-10 place-items-center rounded-xl text-red-500 hover:bg-red-50" aria-label="Hapus"><Trash2 className="h-4 w-4" /></button>
            </li>
          ))}
          {!lines.length && <li className="p-6 text-center text-sm text-slate-400">Belum ada barang. Cari atau scan barcode.</li>}
        </ul>
        <label className="flex items-center gap-2 text-sm font-semibold text-slate-600">
          <Checkbox data-testid="purchase-update-cost-checkbox" checked={f.updateModal} onCheckedChange={(v) => setF({ ...f, updateModal: !!v })} /> Perbarui Harga Modal produk dengan harga beli ini
        </label>
        <div className="flex items-center justify-between rounded-xl bg-slate-900 px-4 py-3 text-white">
          <span className="text-sm font-bold">Total Kulakan</span>
          <span data-testid="purchase-total" className="font-mono text-xl font-extrabold">{rupiah(total)}</span>
        </div>
        <Button data-testid="purchase-save-button" className="h-12 font-bold" disabled={saving} onClick={submit}>
          {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Simpan Barang Masuk
        </Button>
        <BarcodeScanner open={scan} onOpenChange={setScan} onResult={byCode} title="Scan Barang Masuk" />
      </DialogContent>
    </Dialog>
  );
}
