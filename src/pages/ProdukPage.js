import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  AlertTriangle,
  MessageCircle,
  PackagePlus,
  Pencil,
  Plus,
  Search,
  Settings2,
  Trash2,
} from "lucide-react";
import RestockDialog from "../components/RestockDialog";
import PurchaseDialog from "../components/PurchaseDialog";
import PurchaseHistory from "../components/PurchaseHistory";
import { Input } from "../components/ui/input";
import ImportProduk from "../components/ImportProduk";
import { Button } from "../components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "../components/ui/alert-dialog";
import { useData } from "../context/DataContext";
import { rupiah, slug } from "../lib/format";
import { loadCategories, getSecondPriceLabel } from "../lib/categories";
import { isCashierMode } from "../lib/ownerLock";
import { errMsg } from "../lib/api";
import { StockBadge } from "../components/pos/ProductTile";
import ProductForm from "../components/ProductForm";
import CategoryManagerDialog from "../components/CategoryManagerDialog";

const Row = ({ p, onEdit, onDelete, locked, secondLabel, isOtomotif }) => (
  <li
    data-testid={`product-row-${p.barcode}`}
    className={`flex min-w-0 items-center gap-3 rounded-2xl border bg-white p-3.5 shadow-2xs transition-all hover:border-blue-300 ${
      p.stok <= 5 ? "border-amber-300 bg-amber-50/20" : "border-slate-200/80"
    }`}
  >
    <div className="min-w-0 flex-1">
      <div className="flex flex-wrap items-center gap-2">
        <p className="truncate text-sm font-extrabold text-slate-900">{p.namaProduk}</p>
        <StockBadge stok={p.stok} testid={`product-stock-badge-${p.barcode}`} />
      </div>
      <p className="mt-1 truncate text-xs text-slate-500">
        {isOtomotif && p.nomorPart && (
          <span
            data-testid={`product-part-${p.barcode}`}
            className="mr-1.5 rounded bg-slate-100 px-1.5 py-0.5 font-mono-code font-bold text-slate-700"
          >
            #{p.nomorPart}
          </span>
        )}
        <span className="font-mono-code">{p.barcode}</span> · {p.kategori}
        {isOtomotif && p.tipeMobil && (
          <>
            {" "}
            · <span className="font-semibold text-blue-700">{p.tipeMobil}</span>
          </>
        )}
      </p>
      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
        {!locked && (
          <span className="text-slate-500">
            Modal:{" "}
            <span className="font-mono-code font-bold text-slate-700">
              {rupiah(p.hargaModal)}
            </span>
          </span>
        )}
        <span className="text-slate-500">
          Umum:{" "}
          <span className="font-mono-code font-extrabold text-blue-700">
            {rupiah(p.hargaJual)}
          </span>
        </span>
        <span className="text-slate-500">
          {secondLabel}:{" "}
          <span
            data-testid={`product-workshop-price-${p.barcode}`}
            className="font-mono-code font-extrabold text-amber-600"
          >
            {p.hargaBengkel > 0 ? rupiah(p.hargaBengkel) : "= Umum"}
          </span>
        </span>
      </div>
    </div>
    {!locked && (
      <div className="flex shrink-0 items-center gap-1">
        <button
          type="button"
          data-testid={`product-edit-${p.barcode}`}
          onClick={() => onEdit(p)}
          className="btn-press grid h-10 w-10 place-items-center rounded-xl text-slate-600 hover:bg-blue-50 hover:text-blue-600"
          aria-label="Edit"
        >
          <Pencil className="h-4 w-4" />
        </button>
        <button
          type="button"
          data-testid={`product-delete-${p.barcode}`}
          onClick={() => onDelete(p)}
          className="btn-press grid h-10 w-10 place-items-center rounded-xl text-rose-500 hover:bg-rose-50"
          aria-label="Hapus"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    )}
  </li>
);

export default function ProdukPage() {
  const { produk, settings, act, loading } = useData();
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

  const isOtomotif = (settings?.jenisUsaha || "otomotif") === "otomotif";
  const secondLabel = getSecondPriceLabel(settings?.jenisUsaha).replace(/^Harga\s+/i, "");

  useEffect(() => {
    setCategories(loadCategories(produk));
    setKat("Semua");
  }, [settings?.jenisUsaha, produk]);
  useEffect(() => {
    const sync = () => setLocked(isCashierMode());
    window.addEventListener("kasir_owner_lock_changed", sync);
    return () => window.removeEventListener("kasir_owner_lock_changed", sync);
  }, []);

  const low = useMemo(() => produk.filter((p) => p.stok <= 5), [produk]);
  const totalAssetValue = useMemo(
    () =>
      produk.reduce(
        (sum, p) => sum + Math.max(0, Number(p.stok) || 0) * (Number(p.hargaModal) || 0),
        0
      ),
    [produk]
  );

  const list = useMemo(() => {
    const s = q.toLowerCase();
    return produk.filter(
      (p) =>
        (kat === "Semua" || (kat === "Menipis" ? p.stok <= 5 : p.kategori === kat)) &&
        (!s ||
          p.namaProduk.toLowerCase().includes(s) ||
          p.barcode.includes(s) ||
          (isOtomotif && p.tipeMobil.toLowerCase().includes(s)) ||
          (isOtomotif &&
            p.nomorPart
              .toLowerCase()
              .replace(/[\s-]/g, "")
              .includes(s.replace(/[\s-]/g, ""))))
    );
  }, [produk, q, kat, isOtomotif]);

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
    <div className="mx-auto max-w-5xl px-4 py-4 lg:px-7 lg:py-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-blue-600">
            Inventaris &amp; Gudang
          </p>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            Stok &amp; Master Produk
          </h1>
        </div>
        {!locked && (
          <div className="flex w-full flex-wrap gap-2 sm:w-auto">
            <Button
              data-testid="purchase-open-button"
              variant="outline"
              className="btn-press h-11 rounded-xl border-blue-200 bg-blue-50/70 text-xs font-extrabold text-blue-700 hover:bg-blue-100 sm:text-sm"
              onClick={() => setBuy(true)}
            >
              <PackagePlus className="mr-1.5 h-4 w-4" /> Barang Masuk
            </Button>
            <ImportProduk />
            <Button
              data-testid="product-add-button"
              className="btn-press h-11 rounded-xl bg-blue-600 text-xs font-extrabold text-white shadow-sm hover:bg-blue-700 sm:text-sm"
              onClick={() => setForm({ open: true, product: null })}
            >
              <Plus className="mr-1.5 h-4 w-4" /> Tambah Produk
            </Button>
          </div>
        )}
      </div>
      {!locked && (
        <div className="mt-4 grid grid-cols-3 gap-2.5">
          <div className="card-modern px-3.5 py-2.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Total Item
            </p>
            <p className="mt-0.5 font-mono-code text-sm font-extrabold text-slate-900 sm:text-base">
              {produk.length}{" "}
              <span className="font-sans text-[11px] font-semibold text-slate-400">barang</span>
            </p>
          </div>
          <div className="card-modern px-3.5 py-2.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Stok Menipis
            </p>
            <p
              className={`mt-0.5 font-mono-code text-sm font-extrabold sm:text-base ${
                low.length > 0 ? "text-amber-600" : "text-emerald-600"
              }`}
            >
              {low.length}{" "}
              <span className="font-sans text-[11px] font-semibold text-slate-400">item</span>
            </p>
          </div>
          <div className="card-modern px-3.5 py-2.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Nilai Modal Stok
            </p>
            <p className="mt-0.5 break-words font-mono-code text-xs font-extrabold text-blue-700 sm:text-base">
              {rupiah(totalAssetValue)}
            </p>
          </div>
        </div>
      )}

      {!locked && (
        <div className="mt-4 flex w-fit rounded-xl border border-slate-200 bg-slate-100 p-1 text-xs font-bold">
          {[
            ["produk", "Daftar Produk"],
            ["masuk", "Restok dari Supplier"],
          ].map(([k, l]) => (
            <button
              key={k}
              type="button"
              data-testid={`produk-view-${k}`}
              onClick={() => setView(k)}
              className={`rounded-lg px-4 py-2 transition-all ${
                view === k
                  ? "bg-white text-blue-700 shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {l}
            </button>
          ))}
        </div>
      )}

      <PurchaseDialog open={buy} onOpenChange={setBuy} />
      {!locked && view === "masuk" ? (
        <div className="mt-4">
          <PurchaseHistory />
        </div>
      ) : (
        <>
          {low.length > 0 && (
            <div className="mt-4 flex flex-col gap-2.5 rounded-2xl border border-amber-200 bg-amber-50/80 p-3.5 text-amber-950 sm:flex-row sm:items-center">
              <button
                type="button"
                data-testid="low-stock-alert"
                onClick={() => setKat("Menipis")}
                className="flex flex-1 items-center gap-3 text-left"
              >
                <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-amber-100 text-amber-700">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <span className="text-xs sm:text-sm">
                  <b>{low.length} produk stok menipis</b> (≤ 5). Ketuk untuk memfilter.
                </span>
              </button>
              {!locked && (
                <Button
                  data-testid="restock-open-button"
                  className="btn-press h-10 rounded-xl bg-[#25D366] text-xs font-extrabold text-white shadow-2xs hover:bg-[#1fb857]"
                  onClick={() => setRestock(true)}
                >
                  <MessageCircle className="mr-1.5 h-4 w-4" /> Pesan Restock WA
                </Button>
              )}
            </div>
          )}
          <RestockDialog open={restock} onOpenChange={setRestock} items={low} />
          <div className="relative mt-4">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              data-testid="product-search-input"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="h-12 rounded-xl border-slate-200 bg-white pl-10 text-sm shadow-2xs focus:border-blue-600"
              placeholder={
                isOtomotif
                  ? "Cari nama produk / nomor part / tipe mobil / barcode..."
                  : "Cari nama produk / kategori / barcode..."
              }
            />
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            {["Semua", "Menipis", ...categories].map((k) => (
              <button
                type="button"
                key={k}
                data-testid={`product-filter-${slug(k)}`}
                onClick={() => setKat(k)}
                className={`btn-press rounded-full border px-3.5 py-1.5 text-xs font-bold transition-all ${
                  kat === k
                    ? "border-blue-600 bg-blue-600 text-white shadow-2xs"
                    : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900"
                }`}
              >
                {k === "Menipis" ? "Stok Menipis" : k}
              </button>
            ))}
            {!locked && (
              <button
                type="button"
                onClick={() => setCatOpen(true)}
                className="btn-press inline-flex items-center gap-1 rounded-full border border-dashed border-blue-400 bg-blue-50/70 px-3 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-100"
              >
                <Settings2 className="h-3.5 w-3.5" /> Atur Kategori
              </button>
            )}
          </div>

          <ul data-testid="product-list" className="mt-4 grid grid-cols-1 gap-2.5 md:grid-cols-2">
            {list.map((p) => (
              <Row
                key={p.barcode}
                p={p}
                locked={locked}
                secondLabel={secondLabel}
                isOtomotif={isOtomotif}
                onEdit={(x) => setForm({ open: true, product: x })}
                onDelete={setDel}
              />
            ))}
          </ul>

          {!list.length && (
            <div
              data-testid="product-empty-state"
              className="card-modern mt-4 py-14 text-center text-sm text-slate-500"
            >
              {loading ? "Memuat daftar produk..." : produk.length ? "Tidak ada produk yang cocok." : "Belum ada produk."}
              {!loading && !produk.length && !locked && (
                <div className="mt-3">
                  <Button onClick={() => setForm({ open: true, product: null })}>
                    <Plus className="mr-1.5 h-4 w-4" /> Tambah Produk
                  </Button>
                </div>
              )}
            </div>
          )}
        </>
      )}

      <ProductForm
        open={form.open}
        product={form.product}
        onOpenChange={(o) => setForm({ ...form, open: o })}
      />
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
        <AlertDialogContent className="rounded-3xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus produk ini?</AlertDialogTitle>
            <AlertDialogDescription>
              <b>{del?.namaProduk}</b> akan dihapus secara permanen dari master produk.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="product-delete-cancel" className="rounded-xl">
              Batal
            </AlertDialogCancel>
            <AlertDialogAction
              data-testid="product-delete-confirm"
              onClick={confirmDelete}
              className="rounded-xl bg-rose-600 hover:bg-rose-700"
            >
              Ya, Hapus
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
