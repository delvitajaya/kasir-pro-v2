import { useState } from "react";
import { ArrowDownToLine, NotebookPen } from "lucide-react";
import { useData } from "../../context/DataContext";
import { rupiah } from "../../lib/format";

const sameMonth = (a, b) => a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear();
const sumBy = (arr, f) => arr.reduce((a, x) => a + (Number(f(x)) || 0), 0);

const Line = ({ label, value, testid }) => (
  <div className="flex justify-between py-1.5 text-sm"><span className="text-slate-600">{label}</span><span data-testid={testid} className="font-mono font-bold">{rupiah(value)}</span></div>
);

export default function CashKasbonSummary() {
  const { penjualan, kasbon } = useData();
  const [period, setPeriod] = useState("hari");
  const now = new Date();
  const inP = (d) => (period === "hari" ? new Date(d).toDateString() === now.toDateString() : sameMonth(new Date(d), now));

  const sales = penjualan.filter((s) => inP(s.tanggal));
  const by = (m) => sumBy(sales.filter((s) => s.metodeBayar === m), (s) => s.total);
  const ks = sales.filter((s) => s.metodeBayar === "Kasbon");
  const dp = sumBy(ks, (s) => s.dp);
  const cicilan = sumBy(kasbon.flatMap((k) => (k.riwayatBayar || []).filter((r) => r.ket !== "DP" && r.tanggal !== k.tanggal)).filter((r) => inP(r.tanggal)), (r) => r.jumlah);
  const tunai = by("Tunai"), qris = by("QRIS"), transfer = by("Transfer");
  const masuk = tunai + qris + transfer + dp + cicilan;
  const baru = sumBy(ks, (s) => s.total - (Number(s.dp) || 0));

  return (
    <div data-testid="cash-kasbon-summary" className="rounded-3xl border bg-white p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-extrabold">Uang Masuk vs Kasbon</h2>
        <div className="flex rounded-full border p-0.5 text-xs font-bold">
          {[["hari", "Hari Ini"], ["bulan", "Bulan Ini"]].map(([k, l]) => (
            <button key={k} data-testid={`cash-period-${k}`} onClick={() => setPeriod(k)} className={`whitespace-nowrap rounded-full px-3 py-1.5 transition-colors ${period === k ? "bg-slate-900 text-white" : "text-slate-600"}`}>{l}</button>
          ))}
        </div>
      </div>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl bg-green-50 p-4">
          <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-green-800"><ArrowDownToLine className="h-4 w-4" /> Uang Masuk (Kas)</p>
          <p data-testid="report-cash-in" className="mt-1 font-mono text-3xl font-extrabold text-green-800">{rupiah(masuk)}</p>
          <div className="mt-2 divide-y divide-green-100">
            <Line label="Tunai" value={tunai} testid="report-cash-tunai" />
            <Line label="QRIS" value={qris} testid="report-cash-qris" />
            <Line label="Transfer" value={transfer} testid="report-cash-transfer" />
            <Line label="DP Kasbon" value={dp} testid="report-cash-dp" />
            <Line label="Cicilan / Pelunasan Kasbon" value={cicilan} testid="report-cash-cicilan" />
          </div>
        </div>
        <div className="rounded-2xl bg-orange-50 p-4">
          <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-orange-800"><NotebookPen className="h-4 w-4" /> Kasbon Baru (Belum Dibayar)</p>
          <p data-testid="report-kasbon-new" className="mt-1 font-mono text-3xl font-extrabold text-orange-700">{rupiah(baru)}</p>
          <p className="mt-2 text-sm text-orange-900/80">{ks.length} transaksi kasbon pelanggan/bengkel senilai {rupiah(sumBy(ks, (s) => s.total))}, sudah DP {rupiah(dp)}.</p>
          <p className="mt-2 text-xs text-orange-900/60">Omzet = Uang masuk penjualan + Kasbon baru. Cicilan kasbon lama tidak dihitung sebagai omzet.</p>
        </div>
      </div>
    </div>
  );
}
