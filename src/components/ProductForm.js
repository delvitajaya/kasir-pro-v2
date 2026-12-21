import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ScanLine, Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "./ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Button } from "./ui/button";
import { rupiah, tipeList } from "../lib/format";
import { loadCategories, getSecondPriceLabel } from "../lib/categories";
import VehicleInput from "./VehicleInput";
import { errMsg } from "../lib/api";
import { useData } from "../context/DataContext";
import BarcodeScanner from "./BarcodeScanner";

const EMPTY = { barcode: "", namaProduk: "", nomorPart: "", kategori: "Lainnya", tipeMobil: "", hargaModal: "", hargaJual: "", hargaBengkel: "", stok: "" };
const L = ({ children, htmlFor }) => <Label htmlFor={htmlFor} className="text-xs font-bold uppercase tracking-wider text-slate-500">{children}</Label>;

export default function ProductForm({ open, onOpenChange, product }) {
  const { produk, settings, act } = useData();
  const [f, setF] = useState(EMPTY);
  const [scan, setScan] = useState(false);
  const [saving, setSaving] = useState(false);

  const isOtomotif = (settings?.jenisUsaha || "otomotif") === "otomotif";
  const secondPriceLabel = getSecondPriceLabel(settings?.jenisUsaha);
  const secondShortLabel = secondPriceLabel.replace(/^Harga\s+/i, "");

  useEffect(() => { if (open) setF(product || EMPTY); }, [open, product]);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const modal = Number(f.hargaModal) || 0;
  const jual = Number(f.hargaJual) || 0;
  const laba = jual - modal;
  const pct = modal ? Math.round((laba / modal) * 100) : 0;
  const bengkel = Number(f.hargaBengkel) || 0;

  const submit = async (e) => {
    e.preventDefault();
    if (!f.barcode.trim() || !f.namaProduk.trim()) return toast.error("Barcode dan nama produk wajib diisi");
    if (modal < 0 || jual < 0 || bengkel < 0 || Number(f.stok) < 0) return toast.error("Harga dan stok tidak boleh negatif");
    const barcode = f.barcode.trim();
    const changed = product && product.barcode !== barcode;
    if ((!product || changed) && produk.some((p) => p.barcode === barcode)) return toast.error("Barcode sudah terdaftar");
    setSaving(true);
    try {
      await act("saveProduct", {
        barcode,
        namaProduk: f.namaProduk.trim(),
        nomorPart: isOtomotif ? String(f.nomorPart || "").trim() : "",
        kategori: f.kategori,
        tipeMobil: isOtomotif ? tipeList(f.tipeMobil).join(", ") : "",
        hargaModal: modal,
        hargaJual: jual,
        hargaBengkel: bengkel,
        stok: Number(f.stok) || 0,
      });
      if (changed) await act("deleteProduct", { barcode: product.barcode }, { barcode: product.barcode });
      toast.success(product ? "Produk diperbarui" : "Produk ditambahkan");
      onOpenChange(false);
    } catch (err) {
      toast.error("Gagal menyimpan produk: " + errMsg(err));
    } finally {
      setSaving(false);
    }
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-testid="product-form-dialog" className="max-h-[94vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-extrabold">{product ? "Edit Produk" : "Tambah Produk"}</DialogTitle>
          <DialogDescription>Data tersimpan instan secara lokal dan otomatis tersinkron ke Cloud.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-1.5">
            <L htmlFor="pf-barcode">Barcode / Kode Barang</L>
            <div className="flex gap-2">
              <Input id="pf-barcode" data-testid="product-barcode-input" className="h-11 font-mono" inputMode="numeric" value={f.barcode} onChange={set("barcode")} />
              <Button type="button" data-testid="product-scan-barcode-button" variant="secondary" className="h-11 shrink-0 font-bold" onClick={() => setScan(true)}>
                <ScanLine className="mr-1.5 h-4 w-4" /> Scan Barcode
              </Button>
            </div>
          </div>

          <div className="space-y-1.5">
            <L htmlFor="pf-nama">Nama Produk</L>
            <Input id="pf-nama" data-testid="product-name-input" className="h-11" value={f.namaProduk} onChange={set("namaProduk")} />
          </div>

          {isOtomotif && (
            <div className="space-y-1.5">
              <L htmlFor="pf-part">Nomor Part / OEM Code</L>
              <Input id="pf-part" data-testid="product-part-number-input" className="h-11 font-mono uppercase" placeholder="mis. 04465-BZ010" value={f.nomorPart} onChange={set("nomorPart")} />
            </div>
          )}

          <div className="space-y-1.5">
            <L>Kategori Barang</L>
            <Select value={f.kategori} onValueChange={(v) => setF({ ...f, kategori: v })}>
              <SelectTrigger data-testid="product-category-select" className="h-11"><SelectValue /></SelectTrigger>
              <SelectContent>
                {Array.from(new Set([...loadCategories(produk), f.kategori || "Lainnya"])).map((k) => (
                  <SelectItem key={k} value={k}>{k}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {isOtomotif && (
            <VehicleInput value={f.tipeMobil} onChange={(v) => setF((x) => ({ ...x, tipeMobil: v }))} />
          )}

          <div className="grid grid-cols-3 gap-2">
            <div className="space-y-1.5">
              <L htmlFor="pf-modal">Harga Modal</L>
              <Input id="pf-modal" data-testid="product-cost-input" type="number" min="0" className="h-11 font-mono" value={f.hargaModal} onChange={set("hargaModal")} />
            </div>
            <div className="space-y-1.5">
              <L htmlFor="pf-jual">Harga Umum</L>
              <Input id="pf-jual" data-testid="product-price-input" type="number" min="0" className="h-11 font-mono" value={f.hargaJual} onChange={set("hargaJual")} />
            </div>
            <div className="space-y-1.5">
              <L htmlFor="pf-bengkel">{secondPriceLabel}</L>
              <Input id="pf-bengkel" data-testid="product-workshop-price-input" type="number" min="0" className="h-11 border-orange-200 font-mono" placeholder="= Umum" value={f.hargaBengkel} onChange={set("hargaBengkel")} />
            </div>
          </div>

          <div data-testid="product-margin-info" className={`space-y-1 rounded-xl px-3 py-2.5 text-sm font-bold ${laba >= 0 ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"}`}>
            <div className="flex justify-between">
              <span>Margin Umum</span>
              <span className="font-mono">{rupiah(laba)} / item ({pct}%)</span>
            </div>
            {bengkel > 0 && (
              <div data-testid="product-workshop-margin-info" className="flex justify-between text-orange-800">
                <span>Margin {secondShortLabel}</span>
                <span className="font-mono">{rupiah(bengkel - modal)} / item ({modal ? Math.round(((bengkel - modal) / modal) * 100) : 0}%)</span>
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <L htmlFor="pf-stok">Stok</L>
            <Input id="pf-stok" data-testid="product-stock-input" type="number" min="0" className="h-11 font-mono" value={f.stok} onChange={set("stok")} />
          </div>

          <Button data-testid="product-save-button" type="submit" disabled={saving} className="h-12 w-full font-bold">
            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Simpan Produk
          </Button>
        </form>
        <BarcodeScanner open={scan} onOpenChange={setScan} onResult={(c) => setF((x) => ({ ...x, barcode: c }))} title="Scan Barcode Kemasan" />
      </DialogContent>
    </Dialog>
  );
}
