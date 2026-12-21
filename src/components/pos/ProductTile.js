import { rupiah, priceOf } from "../../lib/format";

export const StockBadge = ({ stok, testid }) => {
  const cls =
    stok <= 0
      ? "bg-rose-100 text-rose-700 ring-1 ring-inset ring-rose-300"
      : stok <= 5
      ? "bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-200"
      : "bg-slate-100 text-slate-700";

  const label = stok <= 0 ? "Habis" : stok <= 5 ? `Sisa ${stok}` : `Stok ${stok}`;

  return (
    <span data-testid={testid} className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-extrabold tracking-wide ${cls}`}>
      {label}
    </span>
  );
};

export default function ProductTile({ p, inCart, onAdd, mode = "Umum", isOtomotif = true }) {
  const isBengkelPrice = mode === "Bengkel" && p.hargaBengkel > 0;
  const outOfStock = p.stok <= 0;

  return (
    <button
      type="button"
      tabIndex={-1}
      onMouseDown={(e) => e.preventDefault()}
      data-testid={`pos-product-${p.barcode}`}
      onClick={(e) => {
        e.currentTarget.blur();
        onAdd(p);
      }}
      disabled={outOfStock}
      className={`btn-press group relative flex flex-col justify-between rounded-2xl border p-3.5 text-left transition-all focus:outline-none disabled:cursor-not-allowed ${
        outOfStock
          ? "border-slate-200 bg-slate-100/80 opacity-65"
          : inCart
          ? "border-blue-600 bg-blue-50/30 ring-2 ring-blue-600/15 hover:-translate-y-0.5 hover:shadow-md"
          : "border-slate-200/90 bg-white shadow-2xs hover:-translate-y-0.5 hover:border-blue-400 hover:shadow-md"
      }`}
    >
      {outOfStock && (
        <span className="absolute right-2.5 top-2.5 rounded-md bg-rose-600 px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-white">
          HABIS
        </span>
      )}

      {!outOfStock && inCart > 0 && (
        <span className="absolute -right-1.5 -top-1.5 grid h-6 min-w-6 place-items-center rounded-full bg-blue-600 px-1.5 font-mono-code text-xs font-extrabold text-white shadow-sm ring-2 ring-white">
          {inCart}
        </span>
      )}

      <div>
        <p className={`line-clamp-2 text-sm font-bold leading-snug ${outOfStock ? "text-slate-500" : "text-slate-900 group-hover:text-blue-700"}`}>
          {p.namaProduk}
        </p>

        <p className="mt-1 truncate font-mono-code text-[10px] text-slate-400">
          {isOtomotif && p.nomorPart ? (
            <span data-testid={`pos-product-part-${p.barcode}`} className="font-semibold text-slate-600">
              #{p.nomorPart} ·{" "}
            </span>
          ) : null}
          {p.barcode}
        </p>

        {isOtomotif && p.tipeMobil && (
          <span className="mt-1.5 inline-block max-w-full truncate rounded-md bg-blue-50 px-1.5 py-0.5 text-[10px] font-bold text-blue-700">
            {p.tipeMobil}
          </span>
        )}
      </div>

      <div className="mt-3 flex items-end justify-between gap-1.5 border-t border-slate-100 pt-2">
        <span data-testid={`pos-product-price-${p.barcode}`} className={`font-mono-code text-sm font-extrabold ${outOfStock ? "text-slate-400" : isBengkelPrice ? "text-amber-600" : "text-blue-700"}`}>
          {rupiah(priceOf(p, mode))}
        </span>
        <StockBadge stok={p.stok} />
      </div>
    </button>
  );
}
