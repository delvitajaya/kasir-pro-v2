import { Minus, Plus, Trash2, ShoppingBasket, Pencil } from "lucide-react";
import { rupiah } from "../../lib/format";

const CartRow = ({ it, setQty, setPrice, remove }) => (
  <li data-testid={`cart-item-${it.barcode}`} className="fade-up flex flex-col gap-2 py-3">
    <div className="flex items-center justify-between gap-2">
      <p style={{ color: "#0f172a" }} className="min-w-0 flex-1 truncate text-sm font-extrabold text-slate-900">
        {it.namaProduk}
      </p>
      <span style={{ color: "#047857" }} className="shrink-0 font-mono text-sm font-extrabold text-emerald-700">
        {rupiah(it.hargaJual * it.qty)}
      </span>
    </div>

    <div className="flex items-center justify-between gap-2">
      <div className="flex items-center gap-1.5">
        <span style={{ color: "#475569" }} className="text-[11px] font-bold text-slate-600">Rp</span>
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
            style={{ backgroundColor: "#ffffff", color: "#0f172a", borderColor: "#cbd5e1" }}
            className="h-8 w-24 rounded-lg border px-2 pr-6 font-mono text-xs font-extrabold focus:border-pink-600 focus:outline-none"
          />
          <Pencil className="pointer-events-none absolute right-2 h-3 w-3 text-slate-500" />
        </div>
        <span style={{ color: "#475569" }} className="text-xs font-bold text-slate-600">× {it.qty}</span>
      </div>

      <div className="flex items-center gap-1.5">
        <div
          style={{ backgroundColor: "#f8fafc", color: "#0f172a", borderColor: "#cbd5e1" }}
          className="flex items-center rounded-xl border"
        >
          <button
            data-testid={`cart-item-decrease-${it.barcode}`}
            onClick={() => setQty(it.barcode, it.qty - 1)}
            style={{ color: "#0f172a" }}
            className="grid h-9 w-9 place-items-center hover:text-pink-700"
            aria-label="Kurangi"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <span
            data-testid={`cart-item-qty-${it.barcode}`}
            style={{ color: "#0f172a" }}
            className="w-6 text-center font-mono text-xs font-extrabold"
          >
            {it.qty}
          </span>
          <button
            data-testid={`cart-item-increase-${it.barcode}`}
            onClick={() => setQty(it.barcode, it.qty + 1)}
            style={{ color: "#0f172a" }}
            className="grid h-9 w-9 place-items-center hover:text-pink-700"
            aria-label="Tambah"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>

        <button
          data-testid={`cart-item-remove-${it.barcode}`}
          onClick={() => remove(it.barcode)}
          className="grid h-9 w-9 place-items-center rounded-xl text-rose-600 hover:bg-rose-50"
          aria-label="Hapus"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </div>
  </li>
);

export default function CartList({ cart, setQty, setPrice, remove }) {
  if (!cart.length)
    return (
      <div data-testid="cart-empty" className="grid place-items-center gap-2 py-10 text-center text-slate-500">
        <ShoppingBasket className="h-10 w-10 text-slate-400" />
        <p style={{ color: "#0f172a" }} className="text-sm font-extrabold text-slate-900">Keranjang masih kosong</p>
        <p className="text-xs text-slate-500">Scan barcode atau ketuk produk untuk menambah.</p>
      </div>
    );

  return (
    <ul data-testid="cart-list" className="divide-y divide-slate-200">
      {cart.map((it) => (
        <CartRow key={it.barcode} it={it} setQty={setQty} setPrice={setPrice} remove={remove} />
      ))}
    </ul>
  );
}
