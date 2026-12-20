import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, MessageCircle, PackagePlus, Pencil, Plus, Search, Settings2, Trash2 } from "lucide-react";
import RestockDialog from "../components/RestockDialog";
import PurchaseDialog from "../components/PurchaseDialog";
import PurchaseHistory from "../components/PurchaseHistory";
import { Input } from "../components/ui/input";
import { Button } from "../components/ui/button";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "../components/ui/alert-dialog";
import { useData } from "../context/DataContext";
import { rupiah, slug } from "../lib/format";
import { loadCategories } from "../lib/categories";
import { isCashierMode } from "../lib/ownerLock";
import { errMsg } from "../lib/api";
import { StockBadge } from "../components/pos/ProductTile";
import ProductForm from "../components/ProductForm";
import CategoryManagerDialog from "../components/CategoryManagerDialog";

const Row = ({ p, onEdit, onDelete, locked }) => (
  <li data-testid={`product-row-${p.barcode}`} className={`fade-up flex min-w-0 items-center gap-3 rounded-2xl border bg-white p-3 ${p.stok <= 5 ? "border-amber-300" : ""}`}>
    <div className="min-w-0 flex-1">
      <div className="flex flex-wrap items-center gap-2">
        <p className="truncate font-bold">{p.namaProduk}</p>
        <StockBadge stok={p.stok} testid={`product-stock-badge-${p.barcode}`} />
      </div>
      <p className="mt-0.5 text-xs text-slate-500">
        {p.nomorPart && <span data-testid={`product-part-${p.barcode}`} className="mr-1 rounded bg-slate-100 px-1.5 py-0.5 font-mono font-bold text-slate-700">#{p.nomorPart}</span>}
        <span className="font-mono">{p.barcode}</span> · {p.kategori}
        {p.tipeMobil && <> · <span className="font-semibold text-blue-700">{p.tipeMobil}</span></>}
      </p>
      <p className="mt-1 text-xs">
        {!locked && <><span className="text-slate-500">Modal</span> <span className="font-mono font-semibold">{rupiah(p.hargaModal)}</span> </>}
        <span className={!locked ? "ml-2 text-slate-500" : "text-slate-500"}>Umum</span> <span className="font-mono font-bold text-emerald-700">{rupiah(p.hargaJual)}</span>
        <span className="ml-2 text-slate-500">Bengkel</span> <span data-testid={`product-workshop-price-${p.barcode}`} className="font-mono font-bold text-orange-600">{p.hargaBengkel > 0 ? rupiah(p.hargaBengkel) : "= Umum"}</span>
      </p>
    </div>
    {!locked && (
      <>
        <button data-testid={`product-edit-${p.barcode}`} onClick={() => onEdit(p)} className="grid h-11 w-11 place-items-center rounded-xl hover:bg-slate-100" aria-label="Edit"><Pencil className="h-4 w-4" /></button>
        <button data-testid={`product-delete-${p.barcode}`} onClick={() => onDelete(p)} className="grid h-11 w-11 place-items-center rounded-xl text-red-500 hover:bg-red-50" aria-label="Hapus"><Trash2 className="h-4 w-4" /></button>
      </>
    )}
  </li>
);

export default function ProdukPage() {
  const { produk, act, loading } = useData();
  const [locked, setLocked] = useState(() => isCashierMode());
  const [q, setQ] = useState("");
  const [kat, setKat] = useState("Semua");
  const [form, setForm] = useState({ open: false, product: null });
  const [del, setDel] = useState(null);
  const [restock, setRestock] = useState(false);
  const [buy, setBuy] = useState(false);
  const [view, setView] = useState("produk");
  const [catOpen, setCatOpen] = useState(false);
  const [categories, setCategories] = useState(() => loadCategories(produk));

  useEffect(() => {
    const sync = () => setLocked(isCashierMode());
    window.addEventListener("kasir_owner_lock_changed", sync);
    return () => window.removeEventListener("kasir_owner_lock_changed", sync);
  }, []);

  const low = produk.filter((p) => p.stok <= 5);
  const list = useMemo(() => {
    const s = q.toLowerCase();
    return produk.filter((p) => (kat === "Semua" || (kat === "Menipis" ? p.stok <= 5 : p.kategori === kat)) && (!s || p.namaProduk.toLowerCase().includes(s) || p.barcode.includes(s) || p.tipeMobil.toLowerCase().includes(s) || p.nomorPart.toLowerCase().replace(/[\s-]/g, "").includes(s.replace(/[\s-]/g, ""))));
  }, [produk, q, kat]);

  const confirmDelete = async () => {
    try {
      await act("deleteProduct", { barcode: del.barcode }, { barcode: del.barcode });
      toast.success("Produk dihapus");
    } catch (e) {
      toast.error("Gagal menghapus: " + errMsg(e));
    }
    setDel(null);
  };
  return (
    <div className="mx-auto max-w-5xl px-4 py-4 lg:px-8 lg:py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-700">Master Produk</p>
          <h1 className="text-3xl font-extrabold tracking-tight lg:text-4xl">{produk.length} barang</h1>
        </div>
        {!locked && (
          <div className="flex gap-2">
            <Button data-testid="purchase-open-button" variant="outline" className="h-11 border-emerald-300 font-bold text-emerald-800" onClick={() => setBuy(true)}><PackagePlus className="mr-1.5 h-4 w-4" /> Barang Masuk</Button>
            <Button data-testid="product-add-button" className="h-11 font-bold" onClick={() => setForm({ open: true, product: null })}><Plus className="mr-1.5 h-4 w-4" /> Tambah</Button>
          </div>
        )}
      </div>

      {!locked && (
        <div className="mt-4 flex w-fit rounded-xl border bg-white p-1 text-sm font-bold">
          {[["produk", "Daftar Produk"], ["masuk", "Restock from Supplier"]].map(([k, l]) => (
            <button key={k} data-testid={`produk-view-${k}`} onClick={() => setView(k)} className={`rounded-lg px-4 py-2 transition-colors ${view === k ? "bg-slate-900 text-white" : "text-slate-600"}`}>{l}</button>
          ))}
        </div>
      )}

      <PurchaseDialog open={buy} onOpenChange={setBuy} />
      {!locked && view === "masuk" ? <div className="mt-4"><PurchaseHistory /></div> : (<>

      {low.length > 0 && (
        <div className="mt-4 flex flex-col gap-2 rounded-2xl border border-amber-300 bg-amber-50 p-3 text-amber-900 sm:flex-row sm:items-center">
          <button data-testid="low-stock-alert" onClick={() => setKat("Menipis")} className="flex flex-1 items-center gap-3 text-left">
            <AlertTriangle className="h-5 w-5 shrink-0" />
            <span className="text-sm"><b>{low.length} produk stok menipis</b> (≤ 5). Ketuk untuk melihat.</span>
          </button>
          {!locked && (
            <Button data-testid="restock-open-button" className="h-11 bg-[#25D366] font-bold text-white hover:bg-[#1fb857]" onClick={() => setRestock(true)}>
              <MessageCircle className="mr-1.5 h-4 w-4" /> Kirim Daftar Restock
            </Button>
          )}
        </div>
      )}
      <RestockDialog open={restock} onOpenChange={setRestock} items={low} />

      <div className="relative mt-4">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <Input data-testid="product-search-input" value={q} onChange={(e) => setQ(e.target.value)} className="h-12 rounded-xl bg-white pl-9" placeholder="Cari nama produk / kode / barcode..." />
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        {["Semua", "Menipis", ...categories].map((k) => (
          <button
            key={k}
            data-testid={`product-filter-${slug(k)}`}
            onClick={() => setKat(k)}
            className={`rounded-full border px-3 py-1.5 text-xs font-bold transition-colors ${
              kat === k ? "border-slate-900 bg-slate-900 text-white" : "bg-white text-slate-600 hover:border-slate-400"
            }`}
          >
            {k === "Menipis" ? "Stok Menipis" : k}
          </button>
        ))}
        {!locked && (
          <button
            type="button"
            onClick={() => setCatOpen(true)}
            className="inline-flex items-center gap-1 rounded-full border border-dashed border-emerald-500 bg-emerald-50/70 px-3 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100"
          >
            <Settings2 className="h-3.5 w-3.5" /> Atur Kategori
          </button>
        )}
      </div>

      <ul data-testid="product-list" className="mt-4 grid grid-cols-1 gap-2 md:grid-cols-2">
        {list.map((p) => <Row key={p.barcode} p={p} locked={locked} onEdit={(x) => setForm({ open: true, product: x })} onDelete={setDel} />)}
      </ul>
      {!list.length && <p data-testid="product-empty-state" className="py-16 text-center text-sm text-slate-500">{loading ? "Memuat..." : "Belum ada produk."}</p>}
      </>)}

      <ProductForm open={form.open} product={form.product} onOpenChange={(o) => setForm({ ...form, open: o })} />
      <CategoryManagerDialog
        open={catOpen}
        onOpenChange={setCatOpen}
        produk={produk}
        onChanged={(next) => {
          setCategories(next);
          if (kat !== "Semua" && kat !== "Menipis" && !next.includes(kat)) setKat("Semua");
        }}
      />
      <AlertDialog open={!!del} onOpenChange={(o) => !o && setDel(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus produk?</AlertDialogTitle>
            <AlertDialogDescription>{del?.namaProduk} akan dihapus dari daftar.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="product-delete-cancel">Batal</AlertDialogCancel>
            <AlertDialogAction data-testid="product-delete-confirm" onClick={confirmDelete} className="bg-red-600 hover:bg-red-700">Hapus</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
