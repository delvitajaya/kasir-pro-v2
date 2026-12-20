import { useState } from "react";
import { ChevronDown, Truck } from "lucide-react";
import { useData } from "../context/DataContext";
import { rupiah, tanggalID } from "../lib/format";

const Card = ({ b }) => {
  const [open, setOpen] = useState(false);
  return (
    <li data-testid={`purchase-row-${b.idPembelian}`} className="fade-up min-w-0 rounded-2xl border bg-white">
      <button data-testid={`purchase-row-toggle-${b.idPembelian}`} onClick={() => setOpen(!open)} className="flex w-full items-center gap-3 p-4 text-left">
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-50"><Truck className="h-5 w-5 text-emerald-700" /></div>
        <div className="min-w-0 flex-1">
          <p className="truncate font-extrabold">{b.namaSupplier}</p>
          <p className="truncate text-xs text-slate-500">{tanggalID(b.tanggal)} · {b.items.length} item{b.noFaktur && ` · Faktur ${b.noFaktur}`}</p>
        </div>
        <span className="font-mono text-sm font-extrabold">{rupiah(b.total)}</span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <ul className="divide-y border-t px-4 text-sm">
          {b.items.map((i) => (
            <li key={i.barcode} className="flex justify-between gap-2 py-2">
              <span className="min-w-0 truncate">{i.namaProduk}</span>
              <span className="shrink-0 font-mono text-xs">+{i.qty} × {rupiah(i.hargaBeli)}</span>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
};

export default function PurchaseHistory() {
  const { pembelian } = useData();
  const list = pembelian.slice().sort((a, b) => new Date(b.tanggal) - new Date(a.tanggal));
  const month = new Date();
  const totalBulan = pembelian.filter((b) => { const d = new Date(b.tanggal); return d.getMonth() === month.getMonth() && d.getFullYear() === month.getFullYear(); }).reduce((a, b) => a + b.total, 0);
  return (
    <div className="space-y-3">
      <div className="rounded-2xl border bg-white p-4">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Total Kulakan Bulan Ini</p>
        <p data-testid="purchase-month-total" className="font-mono text-2xl font-extrabold">{rupiah(totalBulan)}</p>
      </div>
      <ul data-testid="purchase-history-list" className="grid grid-cols-1 gap-2 md:grid-cols-2">
        {list.map((b) => <Card key={b.idPembelian} b={b} />)}
      </ul>
      {!list.length && <p data-testid="purchase-empty-state" className="py-12 text-center text-sm text-slate-500">Belum ada riwayat barang masuk.</p>}
    </div>
  );
}
