import { useEffect, useState } from "react";
import { ChevronRight, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { useData } from "../../context/DataContext";
import { rupiah, tanggalID, todayISO, localDate } from "../../lib/format";
import { isCashierMode } from "../../lib/ownerLock";
import { errMsg } from "../../lib/api";
import ReceiptModal from "../ReceiptModal";

const METHOD_CLS = { Tunai: "bg-green-100 text-green-800", QRIS: "bg-violet-100 text-violet-800", Transfer: "bg-blue-100 text-blue-800", Kasbon: "bg-orange-100 text-orange-800" };

export default function RiwayatTab() {
  const { penjualan, act } = useData();
  const [sale, setSale] = useState(null);
  const [month, setMonth] = useState(() => todayISO().slice(0, 7));
  const [q, setQ] = useState("");
  const [locked, setLocked] = useState(() => isCashierMode());
  const [filter, setFilter] = useState("semua");
  const [voidingId, setVoidingId] = useState("");

  useEffect(() => {
    const sync = () => setLocked(isCashierMode());
    window.addEventListener("kasir_owner_lock_changed", sync);
    return () => window.removeEventListener("kasir_owner_lock_changed", sync);
  }, []);

  const key = q.trim().toLowerCase();
  const list = penjualan
    .filter((s) => localDate(s.tanggal).startsWith(month))
    .filter((s) => !key || `${s.idTransaksi} ${s.namaPelanggan || ""}`.toLowerCase().includes(key))
    .filter((s) => filter === "semua" || (filter === "kasbon") === (s.metodeBayar === "Kasbon"))
    .sort((a, b) => new Date(b.tanggal) - new Date(a.tanggal));

  const voidSale = async (trx) => {
    if (isCashierMode()) return toast.error("Hanya Owner yang dapat membatalkan transaksi!");
    if (!window.confirm(`Batalkan nota ${trx.idTransaksi} senilai ${rupiah(trx.total)}?\n\nStok barang akan dikembalikan.`)) return;
    setVoidingId(trx.idTransaksi);
    try {
      await act("voidSale", { idTransaksi: trx.idTransaksi });
      toast.success("Transaksi dibatalkan & stok dikembalikan.");
    } catch (err) {
      toast.error("Gagal membatalkan transaksi: " + errMsg(err));
    } finally {
      setVoidingId("");
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <input type="month" value={month} onChange={(e) => setMonth(e.target.value || todayISO().slice(0, 7))} className="h-11 rounded-xl border bg-white px-3 text-sm font-semibold" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nomor nota / pelanggan" className="h-11 min-w-0 flex-1 rounded-xl border bg-white px-3 text-sm" />
      </div>
      <div className="flex w-fit rounded-full border bg-white p-0.5 text-xs font-bold">
        {[["semua", "Semua"], ["lunas", "Lunas / Kas"], ["kasbon", "Kasbon"]].map(([k, l]) => (
          <button key={k} type="button" onClick={() => setFilter(k)} className={`rounded-full px-3 py-1.5 ${filter === k ? "bg-slate-900 text-white" : "text-slate-600"}`}>{l}</button>
        ))}
      </div>
      <ul className="divide-y overflow-hidden rounded-2xl border bg-white">
        {list.map((s) => (
          <li key={s.idTransaksi} className="flex items-center justify-between pr-2 hover:bg-slate-50">
            <button type="button" onClick={() => setSale(s)} className="flex min-w-0 flex-1 items-center gap-2 px-3 py-3 text-left">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold">{s.idTransaksi}</p>
                <p className="truncate text-xs text-slate-500">{tanggalID(s.tanggal)} · {s.items.length} item{s.namaPelanggan && ` · ${s.namaPelanggan}`}</p>
              </div>
              <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${METHOD_CLS[s.metodeBayar] || "bg-slate-100"}`}>{s.metodeBayar}</span>
              <span className="text-right font-mono text-sm font-extrabold">{rupiah(s.total)}</span>
              <ChevronRight className="h-4 w-4 text-slate-300" />
            </button>
            {!locked && (
              <button type="button" disabled={voidingId === s.idTransaksi} onClick={() => voidSale(s)} title="Batalkan transaksi" className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-extrabold text-rose-700 disabled:opacity-50">
                <RotateCcw className="h-3.5 w-3.5" /> Void
              </button>
            )}
          </li>
        ))}
        {!list.length && <li className="py-12 text-center text-sm text-slate-500">Belum ada penjualan yang cocok.</li>}
      </ul>
      <ReceiptModal sale={sale} open={!!sale} onOpenChange={(o) => !o && setSale(null)} />
    </div>
  );
}
