import { Minus, Plus, Trash2, ShoppingBasket, Pencil } from "lucide-react";
import { rupiah } from "../../lib/format";

const CartRow = ({ it, setQty, setPrice, remove }) => (
  <li data-testid={`cart-item-${it.barcode}`} className="flex flex-col gap-2 py-3">
    <div className="flex items-start justify-between gap-2">
      <p className="min-w-0 flex-1 truncate text-sm font-bold text-slate-900">
        {it.namaProduk}
      </p>
      <span className="shrink-0 font-mono-code text-sm font-extrabold text-blue-700">
        {rupiah(it.hargaJual * it.qty)}
      </span>
    </div>

    <div className="flex items-center justify-between gap-2">
      <div className="flex items-center gap-1.5">
        <span className="text-[11px] font-bold text-slate-500">Rp</span>
        <div className="relative flex items-center">
          <input
            type="number"
            inputMode="numeric"
            min={0}
            value={it.hargaJual === 0 ? "" : it.hargaJual}
            onChange={(e) => {
              const raw = e.target.value.replace(/\D/g, "");
              setPrice(it.barcode, raw === "" ? 0 : Number(raw));
            }}
            aria-label={`Edit harga ${it.namaProduk}`}
            className="h-8 w-24 rounded-lg border border-slate-300 bg-white px-2 pr-6 font-mono-code text-xs font-extrabold text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          />
          <Pencil className="pointer-events-none absolute right-2 h-3 w-3 text-slate-400" />
        </div>
        <span className="text-xs font-bold text-slate-500">× {it.qty}</span>
      </div>

      <div className="flex items-center gap-1.5">
        <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50">
          <button
            type="button"
            data-testid={`cart-item-decrease-${it.barcode}`}
            onClick={() => setQty(it.barcode, it.qty - 1)}
            className="grid h-8 w-8 place-items-center text-slate-700 transition-colors hover:text-blue-600"
            aria-label="Kurangi"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <span
            data-testid={`cart-item-qty-${it.barcode}`}
            className="w-6 text-center font-mono-code text-xs font-extrabold text-slate-900"
          >
            {it.qty}
          </span>
          <button
            type="button"
            data-testid={`cart-item-increase-${it.barcode}`}
            onClick={() => setQty(it.barcode, it.qty + 1)}
            className="grid h-8 w-8 place-items-center text-slate-700 transition-colors hover:text-blue-600"
            aria-label="Tambah"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>

        <button
          type="button"
          data-testid={`cart-item-remove-${it.barcode}`}
          onClick={() => remove(it.barcode)}
          className="grid h-8 w-8 place-items-center rounded-xl text-rose-600 transition-colors hover:bg-rose-50"
          aria-label="Hapus"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </div>
  </li>
);

export default function CartList({ cart, setQty, setPrice, remove }) {
  if (!cart.length) {
    return (
      <div
        data-testid="cart-empty"
        className="grid place-items-center gap-2 py-12 text-center text-slate-500"
      >
        <div className="grid h-14 w-14 place-items-center rounded-2xl bg-slate-100 text-slate-400">
          <ShoppingBasket className="h-7 w-7" />
        </div>
        <p className="mt-1 text-sm font-extrabold text-slate-900">Keranjang masih kosong</p>
        <p className="max-w-[210px] text-xs text-slate-500">
          Scan barcode atau ketuk kartu produk untuk mulai transaksi.
        </p>
      </div>
    );
  }

  return (
    <ul data-testid="cart-list" className="divide-y divide-slate-100">
      {cart.map((it) => (
        <CartRow key={it.barcode} it={it} setQty={setQty} setPrice={setPrice} remove={remove} />
      ))}
    </ul>
  );
}
