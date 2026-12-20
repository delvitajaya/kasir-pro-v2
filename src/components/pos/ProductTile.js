import { rupiah, priceOf } from "../../lib/format";

export const StockBadge = ({ stok, testid }) => {
  const cls = stok <= 0 ? "bg-red-100 text-red-700" : stok <= 5 ? "bg-amber-100 text-amber-800" : "bg-emerald-50 text-emerald-700";
  const label = stok <= 0 ? "Habis" : stok <= 5 ? `Menipis · ${stok}` : `Stok ${stok}`;
  return <span data-testid={testid} className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${cls}`}>{label}</span>;
};

export default function ProductTile({ p, inCart, onAdd, mode = "Umum" }) {
  return (
    <button data-testid={`pos-product-${p.barcode}`} onClick={() => onAdd(p)} disabled={p.stok <= 0}
      className={`group relative flex flex-col justify-between rounded-2xl border bg-white p-3 text-left transition-[transform,box-shadow,border-color] hover:-translate-y-0.5 hover:border-emerald-400 hover:shadow-md active:scale-[.98] disabled:opacity-50 ${inCart ? "border-emerald-500 ring-2 ring-emerald-100" : ""}`}>
      {inCart > 0 && <span className="absolute -right-1.5 -top-1.5 grid h-6 min-w-6 place-items-center rounded-full bg-emerald-600 px-1.5 font-mono text-xs font-bold text-white">{inCart}</span>}
      <div>
        <p className="line-clamp-2 text-sm font-bold leading-snug">{p.namaProduk}</p>
        <p className="mt-0.5 truncate font-mono text-[10px] text-slate-400">{p.nomorPart ? <span data-testid={`pos-product-part-${p.barcode}`} className="font-semibold text-slate-600">#{p.nomorPart} · </span> : null}{p.barcode}</p>
        {p.tipeMobil && <p className="mt-1 truncate text-[11px] font-semibold text-blue-700">{p.tipeMobil}</p>}
      </div>
      <div className="mt-3 flex items-end justify-between gap-1">
        <span data-testid={`pos-product-price-${p.barcode}`} className={`font-mono text-sm font-extrabold ${mode === "Bengkel" && p.hargaBengkel > 0 ? "text-orange-600" : "text-emerald-700"}`}>{rupiah(priceOf(p, mode))}</span>
        <StockBadge stok={p.stok} />
      </div>
    </button>
  );
}
