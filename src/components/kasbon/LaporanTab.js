import { useEffect, useMemo, useState } from "react";
import { TrendingUp, Wallet, CalendarDays, ChevronRight, CreditCard, AlertCircle, Share2, BarChart3, Award, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { useData } from "../../context/DataContext";
import { rupiah, tanggalID } from "../../lib/format";
import { isCashierMode } from "../../lib/ownerLock";
import { errMsg } from "../../lib/api";
import ReceiptModal from "../ReceiptModal";
import CashKasbonSummary from "./CashKasbonSummary";
import BestSellerChart from "./BestSellerChart";

const sameDay = (a, b) => a.toDateString() === b.toDateString();

const toMonthKey = (d) => {
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return "";
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
};

const formatBulanTahun = (monthKey) => {
  if (!monthKey) return "-";
  const [y, m] = monthKey.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString("id-ID", { month: "long", year: "numeric" });
};

const Stat = ({ testid, label, value, sub, icon: Icon, cls }) => (
  <div className={`rounded-3xl border p-4 sm:p-5 ${cls}`}>
    <div className="flex items-center justify-between gap-2">
      <p className="text-[11px] font-bold uppercase tracking-[0.14em] opacity-85">{label}</p>
      <Icon className="h-4 w-4 shrink-0 opacity-75" />
    </div>
    <p data-testid={testid} className="mt-2 font-mono text-xl font-extrabold tracking-tight sm:text-2xl">{rupiah(value)}</p>
    <p className="mt-1 text-xs opacity-80">{sub}</p>
  </div>
);

const METHOD_CLS = { Tunai: "bg-green-100 text-green-800", QRIS: "bg-violet-100 text-violet-800", Transfer: "bg-blue-100 text-blue-800", Kasbon: "bg-orange-100 text-orange-800" };
const METHOD_BAR = { Tunai: "bg-emerald-500", QRIS: "bg-violet-500", Transfer: "bg-blue-500", Kasbon: "bg-amber-500" };

export default function LaporanTab() {
  const { penjualan, settings, act } = useData();
  const [sale, setSale] = useState(null);
  const [filter, setFilter] = useState("semua");
  const [locked, setLocked] = useState(() => isCashierMode());
  const [voidingId, setVoidingId] = useState("");
  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState(() => toMonthKey(now));
  const [activeDay, setActiveDay] = useState(null);

  useEffect(() => {
    const sync = () => setLocked(isCashierMode());
    window.addEventListener("kasir_owner_lock_changed", sync);
    return () => window.removeEventListener("kasir_owner_lock_changed", sync);
  }, []);
  const handleVoidSale = async (e, trx) => {
    e.stopPropagation();
    if (locked) return toast.error("Hanya Owner yang dapat membatalkan transaksi!");
    const ok = window.confirm(
      `Batalkan (Void) nota ${trx.idTransaksi} senilai ${rupiah(trx.total)}?\n\nStok barang akan otomatis dikembalikan ke gudang.`
    );
    if (!ok) return;

    setVoidingId(trx.idTransaksi);
    try {
      await act("voidSale", { idTransaksi: trx.idTransaksi });
      toast.success(`Transaksi ${trx.idTransaksi} dibatalkan & stok dikembalikan!`);
    } catch (err) {
      toast.error("Gagal membatalkan transaksi: " + errMsg(err));
    } finally {
      setVoidingId("");
    }
  };

  const sum = (arr, k) => arr.reduce((a, s) => a + (Number(s[k]) || 0), 0);
  const today = useMemo(() => penjualan.filter((s) => sameDay(new Date(s.tanggal), now)), [penjualan]); // eslint-disable-line react-hooks/exhaustive-deps
  const monthSales = useMemo(() => penjualan.filter((s) => toMonthKey(s.tanggal) === selectedMonth), [penjualan, selectedMonth]);

  const monthlyStats = useMemo(() => {
    const omzet = sum(monthSales, "total");
    const laba = sum(monthSales, "labaKotor");
    const margin = omzet > 0 ? ((laba / omzet) * 100).toFixed(1) : "0.0";
    let uangMasuk = 0;
    let sisaPiutang = 0;
    const perMetode = { Tunai: 0, QRIS: 0, Transfer: 0, Kasbon: 0 };

    monthSales.forEach((s) => {
      const total = Number(s.total) || 0;
      const metode = s.metodeBayar || "Tunai";
      if (perMetode[metode] !== undefined) perMetode[metode] += total;
      else perMetode[metode] = total;

      if (metode === "Kasbon") {
        const dp = Number(s.dp) || 0;
        const sisa = s.sisaKasbon !== undefined && s.sisaKasbon !== "" ? Number(s.sisaKasbon) : Math.max(0, total - dp);
        uangMasuk += dp;
        sisaPiutang += sisa;
      } else {
        uangMasuk += total;
      }
    });
    return { omzet, laba, margin, uangMasuk, sisaPiutang, perMetode };
  }, [monthSales]);

  const dailyChart = useMemo(() => {
    const [y, m] = (selectedMonth || toMonthKey(now)).split("-").map(Number);
    const daysInMonth = new Date(y, m, 0).getDate();
    const map = {};
    for (let d = 1; d <= daysInMonth; d++) map[d] = { day: d, omzet: 0, laba: 0, count: 0 };
    monthSales.forEach((s) => {
      const dt = new Date(s.tanggal);
      if (!Number.isNaN(dt.getTime()) && map[dt.getDate()]) {
        const d = dt.getDate();
        map[d].omzet += Number(s.total) || 0;
        map[d].laba += Number(s.labaKotor) || 0;
        map[d].count += 1;
      }
    });
    const list = Object.values(map);
    return { list, maxOmzet: Math.max(...list.map((i) => i.omzet), 1) };
  }, [monthSales, selectedMonth]); // eslint-disable-line react-hooks/exhaustive-deps
  const topMonthlyParts = useMemo(() => {
    const map = {};
    monthSales.forEach((s) => {
      (s.items || []).forEach((it) => {
        const key = it.barcode || it.namaProduk;
        if (!map[key]) map[key] = { nama: it.namaProduk || "-", qty: 0, omzet: 0 };
        const q = Number(it.qty) || 0;
        map[key].qty += q;
        map[key].omzet += q * (Number(it.hargaJual) || 0);
      });
    });
    const list = Object.values(map).sort((a, b) => b.qty - a.qty).slice(0, 5);
    return { list, maxQty: list[0]?.qty || 1 };
  }, [monthSales]);

  const sortedHistory = useMemo(
    () => monthSales.filter((s) => filter === "semua" || (filter === "kasbon" ? s.metodeBayar === "Kasbon" : s.metodeBayar !== "Kasbon")).sort((a, b) => new Date(b.tanggal) - new Date(a.tanggal)),
    [monthSales, filter]
  );

  const shareMonthlyWhatsApp = () => {
    const namaToko = settings?.namaToko || "Toko Usaha";
    const bulanLabel = formatBulanTahun(selectedMonth);
    const topText = topMonthlyParts.list.map((p, i) => `${i + 1}. ${p.nama} (${p.qty} pcs)`).join("\n");
    const msg = [
      `*LAPORAN BULANAN - ${namaToko.toUpperCase()}*`,
      `Periode: *${bulanLabel}*`,
      `--------------------------------`,
      `Total Transaksi: ${monthSales.length}x`,
      `Total Omzet: *${rupiah(monthlyStats.omzet)}*`,
      `Estimasi Laba Kotor: *${rupiah(monthlyStats.laba)}* (${monthlyStats.margin}%)`,
      `Uang Masuk (Lunas/DP): ${rupiah(monthlyStats.uangMasuk)}`,
      `Piutang Kasbon Baru: ${rupiah(monthlyStats.sisaPiutang)}`,
      ``,
      `*Metode Bayar:* Tunai ${rupiah(monthlyStats.perMetode.Tunai || 0)} | QRIS ${rupiah(monthlyStats.perMetode.QRIS || 0)} | Transfer ${rupiah(monthlyStats.perMetode.Transfer || 0)} | Kasbon ${rupiah(monthlyStats.perMetode.Kasbon || 0)}`,
      topText ? `\n*Top Produk Terlaris:*\n${topText}` : "",
    ].filter(Boolean).join("\n");
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, "_blank", "noopener,noreferrer");
  };

  const selectedDayInfo = activeDay ? dailyChart.list.find((d) => d.day === activeDay) : null;

  return (
    <div className="space-y-6">
      <div className="grid gap-3 md:grid-cols-2">
        <Stat testid="report-today-revenue" label="Omzet Hari Ini" value={sum(today, "total")} sub={`${today.length} transaksi hari ini`} icon={Wallet} cls="border-emerald-200 bg-emerald-600 text-white" />
        <Stat testid="report-today-profit" label="Laba Kotor Hari Ini" value={sum(today, "labaKotor")} sub={`Dari ${today.length} nota penjualan`} icon={TrendingUp} cls="bg-white" />
      </div>

      <CashKasbonSummary />
      <div className="rounded-3xl border bg-white p-4 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-emerald-700">Laporan Bulanan</p>
            <h2 className="text-xl font-extrabold tracking-tight text-slate-900">Laporan &amp; Diagram — {formatBulanTahun(selectedMonth)}</h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input type="month" aria-label="Pilih Bulan Laporan" value={selectedMonth} onChange={(e) => { setSelectedMonth(e.target.value); setActiveDay(null); }} className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-bold text-slate-800 outline-none focus:border-emerald-600" />
            <button type="button" onClick={shareMonthlyWhatsApp} className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 active:scale-95">
              <Share2 className="h-3.5 w-3.5" /> Kirim WA
            </button>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Stat testid="report-month-revenue" label="Omzet Bulanan" value={monthlyStats.omzet} sub={`${monthSales.length} transaksi`} icon={CalendarDays} cls="border-amber-200 bg-amber-50 text-amber-950" />
          <Stat testid="report-gross-profit" label="Laba Kotor Bulanan" value={monthlyStats.laba} sub={`Margin keuntungan ${monthlyStats.margin}%`} icon={TrendingUp} cls="border-emerald-200 bg-emerald-50/70 text-emerald-950" />
          <Stat testid="report-month-cashin" label="Uang Masuk (Lunas)" value={monthlyStats.uangMasuk} sub="Tunai + QRIS + Transfer + DP" icon={CreditCard} cls="bg-slate-50 text-slate-900" />
          <Stat testid="report-month-kasbon" label="Piutang Kasbon Baru" value={monthlyStats.sisaPiutang} sub="Sisa tagihan bulan ini" icon={AlertCircle} cls="border-orange-200 bg-orange-50/70 text-orange-950" />
        </div>

        <div className="mt-6 rounded-2xl border border-slate-100 bg-slate-50/60 p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-emerald-700" />
              <h3 className="text-sm font-extrabold text-slate-800">Diagram Tren Omzet &amp; Laba Harian</h3>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-semibold text-slate-600">
              <span className="flex items-center gap-1"><span className="inline-block h-2.5 w-2.5 rounded-xs bg-emerald-400" /> Omzet</span>
              <span className="flex items-center gap-1"><span className="inline-block h-2.5 w-2.5 rounded-xs bg-emerald-800" /> Laba</span>
            </div>
          </div>

          {selectedDayInfo && (
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-white px-3 py-2 text-xs">
              <span className="font-bold text-slate-800">Tanggal {selectedDayInfo.day} {formatBulanTahun(selectedMonth)} ({selectedDayInfo.count} nota)</span>
              <div className="flex gap-3 font-mono font-bold">
                <span className="text-emerald-700">Omzet: {rupiah(selectedDayInfo.omzet)}</span>
                <span className="text-slate-700">Laba: {rupiah(selectedDayInfo.laba)}</span>
              </div>
            </div>
          )}
          <div className="overflow-x-auto pb-1">
            <div className="flex h-44 min-w-[540px] items-end gap-1.5 border-b border-slate-200 px-1 pt-4">
              {dailyChart.list.map((d) => {
                const hOmzet = d.omzet > 0 ? Math.max(6, Math.round((d.omzet / dailyChart.maxOmzet) * 100)) : 2;
                const hLaba = d.laba > 0 ? Math.max(4, Math.round((d.laba / dailyChart.maxOmzet) * 100)) : 0;
                const isSelected = activeDay === d.day;
                return (
                  <button key={d.day} type="button" onClick={() => setActiveDay(isSelected ? null : d.day)} title={`Tgl ${d.day}: Omzet ${rupiah(d.omzet)} | Laba ${rupiah(d.laba)}`} className={`group flex h-full flex-1 flex-col items-center justify-end rounded-t-md transition-colors ${isSelected ? "bg-emerald-100/70" : "hover:bg-slate-100"}`}>
                    <div className="relative flex w-full flex-1 items-end justify-center px-0.5">
                      <div style={{ height: `${hOmzet}%` }} className={`w-full rounded-t-sm transition-all ${d.omzet > 0 ? "bg-emerald-400 group-hover:bg-emerald-500" : "bg-slate-200"}`} />
                      {hLaba > 0 && <div style={{ height: `${hLaba}%` }} className="absolute bottom-0 w-3/5 rounded-t-sm bg-emerald-800" />}
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="mt-1.5 flex min-w-[540px] gap-1.5 px-1 text-[10px] font-semibold text-slate-500">
              {dailyChart.list.map((d) => (
                <span key={d.day} className={`flex-1 text-center ${activeDay === d.day ? "font-extrabold text-emerald-700" : ""}`}>{d.day}</span>
              ))}
            </div>
          </div>
          <p className="mt-2 text-[11px] text-slate-500">Ketuk salah satu batang tanggal di atas untuk melihat rincian omzet &amp; laba hari tersebut.</p>
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-100 bg-slate-50/60 p-4">
            <h3 className="text-sm font-extrabold text-slate-800">Proporsi Metode Pembayaran</h3>
            <p className="text-xs text-slate-500">Distribusi omzet berdasarkan cara bayar bulan ini</p>
            <div className="mt-3 flex h-3.5 w-full overflow-hidden rounded-full bg-slate-200">
              {Object.entries(monthlyStats.perMetode).map(([m, val]) => {
                const pct = monthlyStats.omzet > 0 ? (val / monthlyStats.omzet) * 100 : 0;
                if (pct <= 0) return null;
                return <div key={m} style={{ width: `${pct}%` }} title={`${m}: ${rupiah(val)} (${pct.toFixed(1)}%)`} className={`${METHOD_BAR[m] || "bg-slate-500"} transition-all`} />;
              })}
            </div>
            <div className="mt-4 space-y-2.5">
              {["Tunai", "QRIS", "Transfer", "Kasbon"].map((m) => {
                const val = monthlyStats.perMetode[m] || 0;
                const pct = monthlyStats.omzet > 0 ? ((val / monthlyStats.omzet) * 100).toFixed(1) : "0.0";
                return (
                  <div key={m} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span className={`inline-block h-2.5 w-2.5 rounded-full ${METHOD_BAR[m]}`} />
                      <span className="font-bold text-slate-700">{m}</span>
                      <span className="rounded-md border bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-500">{pct}%</span>
                    </div>
                    <span className="font-mono font-extrabold text-slate-900">{rupiah(val)}</span>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="rounded-2xl border border-slate-100 bg-slate-50/60 p-4">
            <div className="flex items-center gap-2">
              <Award className="h-4 w-4 text-amber-600" />
              <h3 className="text-sm font-extrabold text-slate-800">Top 5 Produk Terlaris ({formatBulanTahun(selectedMonth)})</h3>
            </div>
            <p className="text-xs text-slate-500">Barang paling banyak keluar untuk prioritas kulakan</p>
            <div className="mt-3 space-y-3">
              {topMonthlyParts.list.map((item, idx) => {
                const widthPct = Math.max(8, Math.round((item.qty / topMonthlyParts.maxQty) * 100));
                return (
                  <div key={idx} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate font-bold text-slate-800">{idx + 1}. {item.nama}</span>
                      <span className="shrink-0 font-mono text-[11px] font-extrabold text-emerald-700">{item.qty} pcs · {rupiah(item.omzet)}</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                      <div style={{ width: `${widthPct}%` }} className="h-full rounded-full bg-amber-500 transition-all" />
                    </div>
                  </div>
                );
              })}
              {!topMonthlyParts.list.length && <p className="py-8 text-center text-xs text-slate-400">Belum ada data penjualan pada bulan ini.</p>}
            </div>
          </div>
        </div>
      </div>

      <BestSellerChart />

      <div>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-extrabold">Riwayat Penjualan — {formatBulanTahun(selectedMonth)}</h2>
          <div className="flex rounded-full border bg-white p-0.5 text-xs font-bold">
            {[["semua", "Semua"], ["lunas", "Lunas / Kas"], ["kasbon", "Kasbon"]].map(([k, l]) => (
              <button key={k} data-testid={`history-filter-${k}`} onClick={() => setFilter(k)} className={`rounded-full px-3 py-1.5 transition-colors ${filter === k ? "bg-slate-900 text-white" : "text-slate-600"}`}>{l}</button>
            ))}
          </div>
        </div>
        <ul data-testid="sales-history-list" className="divide-y overflow-hidden rounded-2xl border bg-white">
          {sortedHistory.map((s) => (
            <li key={s.idTransaksi} className="flex items-center justify-between pr-2 hover:bg-slate-50">
              <button data-testid={`sale-row-${s.idTransaksi}`} onClick={() => setSale(s)} className="flex min-w-0 flex-1 items-center gap-3 px-4 py-3 text-left">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold">{s.idTransaksi}</p>
                  <p className="truncate text-xs text-slate-500">{tanggalID(s.tanggal)} · {s.items.length} item{s.namaPelanggan && ` · ${s.namaPelanggan}`}</p>
                </div>
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${METHOD_CLS[s.metodeBayar] || "bg-slate-100"}`}>{s.metodeBayar}</span>
                <span className="w-28 text-right font-mono text-sm font-extrabold">{rupiah(s.total)}</span>
                <ChevronRight className="h-4 w-4 text-slate-300" />
              </button>
              {!locked && (
                <button
                  type="button"
                  disabled={voidingId === s.idTransaksi}
                  onClick={(e) => handleVoidSale(e, s)}
                  title="Batalkan (Void) transaksi & kembalikan stok"
                  className="btn-press inline-flex shrink-0 items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-extrabold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Void
                </button>
              )}
            </li>
          ))}
          {!sortedHistory.length && <li data-testid="sales-empty-state" className="py-12 text-center text-sm text-slate-500">Belum ada penjualan pada bulan {formatBulanTahun(selectedMonth)}.</li>}
        </ul>
      </div>
      <ReceiptModal sale={sale} open={!!sale} onOpenChange={(o) => !o && setSale(null)} />
    </div>
  );
}
