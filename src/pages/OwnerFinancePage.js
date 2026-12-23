import { useMemo, useState } from "react";
import { Navigate } from "react-router-dom";
import { toast } from "sonner";
import {
  ArrowDownToLine,
  ArrowLeftRight,
  BarChart3,
  Download,
  FileText,
  Landmark,
  Loader2,
  PiggyBank,
  Plus,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { useData } from "../context/DataContext";
import { isCashierMode } from "../lib/ownerLock";
import { rupiah, tanggalID, todayISO, localDate } from "../lib/format";
import { errMsg } from "../lib/api";
import { Button } from "../components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../components/ui/dialog";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";

const STORE_WALLETS = ["Laci Tunai", "Rekening Bank / QRIS", "E-Wallet"];
const SAVINGS_POTS = [
  "Modal Grosir",
  "Dana Darurat Toko",
  "Gaji / Prive Owner",
  "Zakat & Sedekah",
  "Tabungan Ekspansi",
];
const INCOME_CATS = [
  "Modal Tambahan Owner",
  "Pendapatan Jasa / Servis",
  "Bonus Supplier",
  "Pemasukan Lainnya",
];
const EXPENSE_CATS = [
  "Makan & Operasional Harian",
  "Gaji Karyawan",
  "Listrik, Air & Internet",
  "Sewa Tempat / Ruko",
  "Plastik, Kertas Struk & Kemasan",
  "Biaya Lain-lain",
  "Belanja Stok Grosir",
];
const MONTHS_ID = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];
const MONTHS_FULL_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

const toNum = (v) => Number(String(v).replace(/\D/g, "")) || 0;
const handleMoneyChange = (e, onNum) => {
  const el = e.target;
  const raw = el.value;
  const cursor = el.selectionStart ?? raw.length;
  const digitsBefore = raw.slice(0, cursor).replace(/\D/g, "").length;
  const num = toNum(raw);
  const formatted = num ? num.toLocaleString("id-ID") : "";

  onNum(num);

  requestAnimationFrame(() => {
    if (!el || document.activeElement !== el) return;
    if (digitsBefore === 0) {
      el.setSelectionRange(0, 0);
      return;
    }
    let seen = 0;
    let nextPos = formatted.length;
    for (let i = 0; i < formatted.length; i++) {
      if (/\d/.test(formatted[i])) {
        seen++;
        if (seen === digitsBefore) {
          nextPos = i + 1;
          break;
        }
      }
    }
    el.setSelectionRange(nextPos, nextPos);
  });
};

function mapSaleWallet(metode) {
  const m = String(metode || "").toLowerCase();
  if (m === "qris" || m === "transfer") return "Rekening Bank / QRIS";
  return "Laci Tunai";
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function AnnualCashflowChart({ rows, year }) {
  const [hovered, setHovered] = useState(null);
  const maxVal = Math.max(
    1,
    ...rows.flatMap((r) => [r.masuk, r.biaya, Math.max(0, r.tabungan)])
  );

  const chartHeight = 170;
  const formatShort = (n) => {
    if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(n % 1_000_000 === 0 ? 0 : 1)}jt`;
    if (n >= 1_000) return `${Math.round(n / 1_000)}rb`;
    return String(n);
  };

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-slate-50/50 p-3.5 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
        <div className="flex items-center gap-2">
          <div className="grid h-7 w-7 place-items-center rounded-lg bg-blue-50 text-blue-600">
            <BarChart3 className="h-4 w-4" />
          </div>
          <p className="text-xs font-extrabold text-slate-800">
            Grafik Arus Kas {year}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-[11px] font-bold text-slate-600">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" /> Masuk
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-rose-500" /> Biaya
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-blue-500" /> Tabungan
          </span>
        </div>
      </div>

      <div className="relative overflow-x-auto pb-1">
        <div className="min-w-[540px]">
          <div
            className="flex items-end gap-2 border-b border-slate-200 px-1 pt-2"
            style={{ height: chartHeight + 24 }}
          >
            {rows.map((r, idx) => {
              const hMasuk = Math.round((r.masuk / maxVal) * chartHeight);
              const hBiaya = Math.round((r.biaya / maxVal) * chartHeight);
              const hTab = Math.round((Math.max(0, r.tabungan) / maxVal) * chartHeight);
              const isHover = hovered === idx;

              return (
                <div
                  key={r.bulan}
                  onMouseEnter={() => setHovered(idx)}
                  onMouseLeave={() => setHovered(null)}
                  className={`flex flex-1 flex-col items-center justify-end rounded-t-lg px-0.5 transition-colors ${
                    isHover ? "bg-slate-200/50" : ""
                  }`}
                  style={{ height: "100%" }}
                  title={`${r.bulan} ${year}\nMasuk: ${rupiah(r.masuk)}\nBiaya: ${rupiah(r.biaya)}\nTabungan: ${rupiah(r.tabungan)}\nBersih: ${rupiah(r.bersih)}`}
                >
                  <div className="flex items-end gap-[2px]">
                    <div
                      className="w-2.5 rounded-t-sm bg-emerald-500 transition-all sm:w-3"
                      style={{ height: Math.max(r.masuk > 0 ? 3 : 0, hMasuk) }}
                    />
                    <div
                      className="w-2.5 rounded-t-sm bg-rose-500 transition-all sm:w-3"
                      style={{ height: Math.max(r.biaya > 0 ? 3 : 0, hBiaya) }}
                    />
                    <div
                      className="w-2.5 rounded-t-sm bg-blue-500 transition-all sm:w-3"
                      style={{ height: Math.max(r.tabungan > 0 ? 3 : 0, hTab) }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="flex gap-2 px-1 pt-1.5">
            {rows.map((r, idx) => (
              <div
                key={r.bulan}
                className={`flex-1 text-center text-[10px] font-bold ${
                  hovered === idx ? "text-blue-700" : "text-slate-500"
                }`}
              >
                {r.bulan}
              </div>
            ))}
          </div>
        </div>
      </div>

      {hovered !== null ? (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-[11px]">
          <span className="font-extrabold text-slate-800">
            {MONTHS_FULL_ID[hovered]} {year}
          </span>
          <div className="flex flex-wrap gap-3 font-mono-code font-bold">
            <span className="text-emerald-600">Masuk: {rupiah(rows[hovered].masuk)}</span>
            <span className="text-rose-600">Biaya: {rupiah(rows[hovered].biaya)}</span>
            <span className="text-blue-600">Tabungan: {rupiah(rows[hovered].tabungan)}</span>
            <span className="text-slate-900">Bersih: {rupiah(rows[hovered].bersih)}</span>
          </div>
        </div>
      ) : (
        <p className="mt-2 text-right text-[10px] font-semibold text-slate-400">
          Skala maks: Rp{formatShort(maxVal)} · Arahkan kursor / ketuk batang untuk detail
        </p>
      )}
    </div>
  );
}

export default function OwnerFinancePage() {
  const {
    penjualan = [],
    kasbon = [],
    pembelian = [],
    keuangan = [],
    settings = {},
    act,
    loading,
  } = useData();
  const locked = isCashierMode();

  const [selectedYear, setSelectedYear] = useState(() => new Date().getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(() => new Date().getMonth());
  const [openAdd, setOpenAdd] = useState(false);
  const [openWithdraw, setOpenWithdraw] = useState(false);
  const [openOpening, setOpenOpening] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    tanggal: todayISO(),
    jenis: "Expenses",
    kategori: EXPENSE_CATS[0],
    dompet: "Laci Tunai",
    dompetTujuan: "Rekening Bank / QRIS",
    nominal: 0,
    catatan: "",
  });

  const [withdrawForm, setWithdrawForm] = useState({
    tanggal: todayISO(),
    pot: SAVINGS_POTS[0],
    dompetTujuan: "Laci Tunai",
    nominal: 0,
    catatan: "",
  });

  const [openingForm, setOpeningForm] = useState({
    tanggal: todayISO(),
    dompet: "Laci Tunai",
    nominal: 0,
    catatan: "Saldo awal toko",
  });

  const ledger = useMemo(() => {
    const rows = [];

    penjualan.forEach((s) => {
      const metode = String(s.metodeBayar || "Tunai");
      const masuk = metode === "Kasbon" ? Number(s.dp) || 0 : Number(s.total) || 0;
      if (masuk > 0) {
        rows.push({
          id: `SALE-${s.idTransaksi}`,
          tanggal: localDate(s.tanggal),
          jenis: "Income",
          kategori: `Penjualan (${metode})`,
          dompet: mapSaleWallet(metode),
          dompetTujuan: "",
          nominal: masuk,
          catatan: `${s.idTransaksi}${s.namaPelanggan ? ` · ${s.namaPelanggan}` : ""}`,
          auto: true,
        });
      }
    });

    kasbon.forEach((k) => {
      const riwayat = Array.isArray(k.riwayatBayar) ? k.riwayatBayar : [];
      riwayat.forEach((r, idx) => {
        if (r.ket === "DP") return;
        const jml = Number(r.jumlah) || 0;
        if (jml > 0) {
          rows.push({
            id: `KSB-${k.idKasbon}-${idx}`,
            tanggal: localDate(r.tanggal || k.tanggal),
            jenis: "Income",
            kategori: "Pelunasan Kasbon",
            dompet: "Laci Tunai",
            dompetTujuan: "",
            nominal: jml,
            catatan: `${k.namaPelanggan || k.idKasbon}`,
            auto: true,
          });
        }
      });
    });

    pembelian.forEach((b) => {
      const tot = Number(b.total) || 0;
      if (tot > 0) {
        rows.push({
          id: `PUR-${b.idPembelian}`,
          tanggal: localDate(b.tanggal),
          jenis: "Expenses",
          kategori: "Belanja Stok Grosir",
          dompet: "Laci Tunai",
          dompetTujuan: "",
          nominal: tot,
          catatan: `${b.namaSupplier || "Supplier"}${b.noFaktur ? ` (${b.noFaktur})` : ""}`,
          auto: true,
        });
      }
    });

    keuangan.forEach((t) => {
      const isShift = t.jenis === "Shift" || t.kategori === "Rekap Tutup Shift";
      rows.push({
        id: t.id,
        tanggal: localDate(t.tanggal),
        jenis: isShift ? "Shift" : t.jenis,
        kategori: t.kategori || "Lainnya",
        dompet: t.dompet || "Laci Tunai",
        dompetTujuan: t.dompetTujuan || "",
        nominal: Number(t.nominal) || 0,
        catatan: t.catatan || "",
        auto: false,
      });
    });

    return rows.sort((a, b) => b.tanggal.localeCompare(a.tanggal));
  }, [penjualan, kasbon, pembelian, keuangan]);

  const { walletStats, potStats, totalSavings, annualRows, annualTotals, years } = useMemo(() => {
    const wMap = new Map(
      STORE_WALLETS.map((w) => [w, { dompet: w, masuk: 0, keluar: 0, saldo: 0 }])
    );
    const pMap = new Map(SAVINGS_POTS.map((p) => [p, 0]));
    const yearSet = new Set([new Date().getFullYear()]);
    const matrix = MONTHS_ID.map((bulan) => ({
      bulan,
      masuk: 0,
      biaya: 0,
      tabungan: 0,
      bersih: 0,
    }));

    ledger.forEach((r) => {
      const y = parseInt(r.tanggal.slice(0, 4), 10);
      if (!Number.isNaN(y)) yearSet.add(y);
      const isSelectedYear = y === selectedYear;
      const mIdx = parseInt(r.tanggal.slice(5, 7), 10) - 1;

      if (r.jenis === "Income") {
        const w = wMap.get(r.dompet);
        if (w) {
          w.masuk += r.nominal;
          w.saldo += r.nominal;
        }
        if (isSelectedYear && mIdx >= 0 && mIdx < 12) matrix[mIdx].masuk += r.nominal;
      } else if (r.jenis === "Opening") {
        const w = wMap.get(r.dompet);
        if (w) {
          w.saldo += r.nominal;
        }
      } else if (r.jenis === "Expenses") {
        const w = wMap.get(r.dompet);
        if (w) {
          w.keluar += r.nominal;
          w.saldo -= r.nominal;
        }
        if (isSelectedYear && mIdx >= 0 && mIdx < 12) matrix[mIdx].biaya += r.nominal;
      } else if (r.jenis === "Transfer") {
        const from = wMap.get(r.dompet);
        const to = wMap.get(r.dompetTujuan);
        if (from) {
          from.keluar += r.nominal;
          from.saldo -= r.nominal;
        }
        if (to) {
          to.masuk += r.nominal;
          to.saldo += r.nominal;
        }
      } else if (r.jenis === "Savings") {
        const w = wMap.get(r.dompet);
        if (w) {
          if (r.nominal >= 0) w.keluar += r.nominal;
          else w.masuk += Math.abs(r.nominal);
          w.saldo -= r.nominal;
        }
        pMap.set(r.kategori, (pMap.get(r.kategori) || 0) + r.nominal);
        if (isSelectedYear && mIdx >= 0 && mIdx < 12) matrix[mIdx].tabungan += r.nominal;
      }
    });

    const totals = { masuk: 0, biaya: 0, tabungan: 0, bersih: 0 };
    matrix.forEach((row) => {
      row.bersih = row.masuk - row.biaya - row.tabungan;
      totals.masuk += row.masuk;
      totals.biaya += row.biaya;
      totals.tabungan += row.tabungan;
      totals.bersih += row.bersih;
    });

    const potsArr = Array.from(pMap.entries()).map(([nama, total]) => ({ nama, total }));
    const totSav = potsArr.reduce((acc, p) => acc + Math.max(0, p.total), 0);

    return {
      walletStats: Array.from(wMap.values()),
      potStats: potsArr,
      totalSavings: totSav,
      annualRows: matrix,
      annualTotals: totals,
      years: Array.from(yearSet).sort((a, b) => b - a),
    };
  }, [ledger, selectedYear]);

  if (locked) return <Navigate to="/" replace />;

  const openModalWithType = (jenis) => {
    setForm({
      tanggal: todayISO(),
      jenis,
      kategori:
        jenis === "Income"
          ? INCOME_CATS[0]
          : jenis === "Savings"
          ? SAVINGS_POTS[0]
          : jenis === "Transfer"
          ? "Transfer Antar Dompet"
          : EXPENSE_CATS[0],
      dompet: "Laci Tunai",
      dompetTujuan: "Rekening Bank / QRIS",
      nominal: 0,
      catatan: "",
    });
    setOpenAdd(true);
  };

  const handleSaveEntry = async (e) => {
    e.preventDefault();
    if (form.nominal <= 0) return toast.error("Nominal harus lebih dari 0");
    if (form.jenis === "Transfer" && form.dompet === form.dompetTujuan) {
      return toast.error("Dompet asal dan tujuan tidak boleh sama");
    }
    setSaving(true);
    try {
      const payload = {
        id: `KEU-${Date.now()}`,
        tanggal: form.tanggal,
        jenis: form.jenis,
        kategori: form.jenis === "Transfer" ? "Transfer" : form.kategori,
        dompet: form.dompet,
        dompetTujuan: form.jenis === "Transfer" ? form.dompetTujuan : "",
        nominal: Number(form.nominal),
        catatan: form.catatan.trim(),
        dibuatPada: new Date().toISOString(),
      };
      await act("createFinance", payload);
      toast.success("Catatan keuangan berhasil disimpan");
      setOpenAdd(false);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  const handleWithdrawSavings = async (e) => {
    e.preventDefault();
    const curPot = potStats.find((p) => p.nama === withdrawForm.pot)?.total || 0;
    if (withdrawForm.nominal <= 0) return toast.error("Masukkan nominal penarikan");
    if (withdrawForm.nominal > curPot) {
      return toast.error(`Saldo ${withdrawForm.pot} tidak mencukupi`);
    }
    setSaving(true);
    try {
      const payload = {
        id: `KEU-${Date.now()}`,
        tanggal: withdrawForm.tanggal,
        jenis: "Savings",
        kategori: withdrawForm.pot,
        dompet: withdrawForm.dompetTujuan,
        dompetTujuan: "",
        nominal: -Math.abs(Number(withdrawForm.nominal)),
        catatan: withdrawForm.catatan.trim()
          ? `[Tarik Tabungan] ${withdrawForm.catatan.trim()}`
          : `Penarikan ${withdrawForm.pot} ke ${withdrawForm.dompetTujuan}`,
        dibuatPada: new Date().toISOString(),
      };
      await act("createFinance", payload);
      toast.success(`Dana ${rupiah(withdrawForm.nominal)} ditarik ke ${withdrawForm.dompetTujuan}`);
      setOpenWithdraw(false);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  const handleSaveOpening = async (e) => {
    e.preventDefault();
    if (openingForm.nominal <= 0) return toast.error("Nominal saldo awal harus lebih dari 0");
    setSaving(true);
    try {
      const payload = {
        id: `KEU-${Date.now()}`,
        tanggal: openingForm.tanggal,
        jenis: "Opening",
        kategori: "Saldo Awal",
        dompet: openingForm.dompet,
        dompetTujuan: "",
        nominal: Number(openingForm.nominal),
        catatan: openingForm.catatan.trim() || `Saldo awal ${openingForm.dompet}`,
        dibuatPada: new Date().toISOString(),
      };
      await act("createFinance", payload);
      toast.success(`Saldo awal ${openingForm.dompet} berhasil disimpan`);
      setOpenOpening(false);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteManual = async (id) => {
    try {
      await act("deleteFinance", { id });
      toast.success("Catatan dihapus");
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  const exportCSV = () => {
    const header = ["Bulan", "Pemasukan", "Grosir & Biaya", "Tabungan Owner", "Sisa Bersih"];
    const lines = [
      header.join(","),
      ...annualRows.map((r) => [r.bulan, r.masuk, r.biaya, r.tabungan, r.bersih].join(",")),
      ["TOTAL", annualTotals.masuk, annualTotals.biaya, annualTotals.tabungan, annualTotals.bersih].join(","),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Laporan-Keuangan-Owner-${selectedYear}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportMonthlyPDF = () => {
    const monthLabel = MONTHS_FULL_ID[selectedMonth];
    const prefix = `${selectedYear}-${String(selectedMonth + 1).padStart(2, "0")}`;
    const monthRows = ledger
      .filter((r) => r.tanggal.startsWith(prefix))
      .sort((a, b) => a.tanggal.localeCompare(b.tanggal));
    const summary = annualRows[selectedMonth] || { masuk: 0, biaya: 0, tabungan: 0, bersih: 0 };

    const labaKotorBulan = penjualan
      .filter((s) => String(s.tanggal || "").startsWith(prefix))
      .reduce((acc, s) => acc + (Number(s.labaKotor) || 0), 0);

    const maxBar = Math.max(1, summary.masuk, summary.biaya, Math.max(0, summary.tabungan), Math.max(0, labaKotorBulan));
    const pct = (v) => Math.max(v > 0 ? 2 : 0, Math.round((Math.max(0, v) / maxBar) * 100));

    const namaToko = settings?.namaToko || "Toko KasirKu Pro";
    const alamatToko = settings?.alamatToko || "";
    const dicetakPada = new Date().toLocaleString("id-ID");

    const rowsHtml = monthRows.length
      ? monthRows
          .map((r) => {
            const tipe =
              r.jenis === "Income"
                ? "Masuk"
                : r.jenis === "Opening"
                ? "Saldo Awal"
                : r.jenis === "Transfer"
                ? "Transfer"
                : r.jenis === "Savings"
                ? "Tabungan"
                : r.jenis === "Shift"
                ? "Rekap Shift"
                : "Biaya";
            const color =
              r.jenis === "Income" || r.jenis === "Opening"
                ? "#059669"
                : r.jenis === "Savings"
                ? "#2563eb"
                : r.jenis === "Transfer" || r.jenis === "Shift"
                ? "#475569"
                : "#e11d48";
            const sign =
              r.jenis === "Income" || r.jenis === "Opening"
                ? "+"
                : r.jenis === "Expenses"
                ? "-"
                : "";
            const dompetTxt =
              r.jenis === "Transfer" ? `${r.dompet} -> ${r.dompetTujuan}` : r.dompet;

            return `
              <tr>
                <td>${escapeHtml(tanggalID(r.tanggal))}</td>
                <td>${escapeHtml(tipe)}</td>
                <td><strong>${escapeHtml(r.kategori)}</strong>${
              r.catatan ? `<div class="note">${escapeHtml(r.catatan)}</div>` : ""
            }</td>
                <td>${escapeHtml(dompetTxt)}</td>
                <td class="num" style="color:${color};font-weight:700;">${sign}${escapeHtml(
              rupiah(Math.abs(r.nominal))
            )}</td>
              </tr>`;
          })
          .join("")
      : `<tr><td colspan="5" style="text-align:center;padding:24px;color:#64748b;">Tidak ada transaksi tercatat pada ${monthLabel} ${selectedYear}.</td></tr>`;

    const walletsHtml = walletStats
      .map(
        (w) => `
        <div class="wallet-card">
          <div class="w-label">${escapeHtml(w.dompet)}</div>
          <div class="w-val">${escapeHtml(rupiah(w.saldo))}</div>
        </div>`
      )
      .join("");

    const win = window.open("", "_blank", "width=920,height=720");
    if (!win) {
      toast.error("Pop-up diblokir browser. Izinkan pop-up untuk mencetak PDF.");
      return;
    }

    win.document.write(`<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>Laporan Keuangan ${monthLabel} ${selectedYear} - ${escapeHtml(namaToko)}</title>
  <style>
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0f172a; margin: 0; padding: 0; font-size: 12px; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0f172a; padding-bottom: 12px; margin-bottom: 16px; }
    .header h1 { margin: 0; font-size: 20px; font-weight: 800; }
    .header p { margin: 2px 0 0; color: #475569; font-size: 11px; }
    .badge { text-align: right; }
    .badge .period { font-size: 14px; font-weight: 800; color: #1d4ed8; }
    .badge .sub { font-size: 10px; color: #64748b; }
    .summary-grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; margin-bottom: 14px; }
    .card { border: 1px solid #e2e8f0; border-radius: 10px; padding: 9px 10px; background: #f8fafc; }
    .card .label { font-size: 9px; font-weight: 700; text-transform: uppercase; color: #64748b; }
    .card .val { margin-top: 4px; font-size: 13px; font-weight: 800; font-family: ui-monospace, SFMono-Regular, monospace; }
    .chart-box { border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px; background: #fff; margin-bottom: 14px; }
    .chart-title { font-size: 11px; font-weight: 800; text-transform: uppercase; color: #334155; margin-bottom: 10px; }
    .bar-row { display: grid; grid-template-columns: 125px 1fr 105px; align-items: center; gap: 10px; margin-bottom: 7px; font-size: 11px; }
    .bar-row:last-child { margin-bottom: 0; }
    .bar-track { height: 12px; background: #f1f5f9; border-radius: 99px; overflow: hidden; }
    .bar-fill { height: 100%; border-radius: 99px; }
    .bar-val { text-align: right; font-family: ui-monospace, SFMono-Regular, monospace; font-weight: 700; }
    .wallet-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-bottom: 16px; }
    .wallet-card { border: 1px solid #cbd5e1; border-radius: 8px; padding: 8px 10px; }
    .w-label { font-size: 10px; color: #475569; font-weight: 700; }
    .w-val { font-size: 13px; font-weight: 800; margin-top: 2px; font-family: ui-monospace, SFMono-Regular, monospace; }
    h2 { font-size: 12px; font-weight: 800; margin: 14px 0 8px; text-transform: uppercase; letter-spacing: 0.04em; color: #334155; }
    table { width: 100%; border-collapse: collapse; font-size: 11px; }
    th { background: #0f172a; color: #fff; text-align: left; padding: 8px; font-size: 10px; text-transform: uppercase; }
    td { padding: 7px 8px; border-bottom: 1px solid #e2e8f0; vertical-align: top; }
    tr:nth-child(even) td { background: #f8fafc; }
    .num { text-align: right; font-family: ui-monospace, SFMono-Regular, monospace; white-space: nowrap; }
    .note { font-size: 10px; color: #64748b; margin-top: 2px; }
    .footer { margin-top: 20px; font-size: 10px; color: #64748b; display: flex; justify-content: space-between; border-top: 1px solid #e2e8f0; padding-top: 8px; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1>${escapeHtml(namaToko)}</h1>
      ${alamatToko ? `<p>${escapeHtml(alamatToko)}</p>` : ""}
      <p>Laporan Keuangan Bulanan Owner</p>
    </div>
    <div class="badge">
      <div class="period">${monthLabel} ${selectedYear}</div>
      <div class="sub">Dicetak: ${escapeHtml(dicetakPada)}</div>
    </div>
  </div>

  <div class="summary-grid">
    <div class="card">
      <div class="label">Omzet &amp; Masuk</div>
      <div class="val" style="color:#059669;">${escapeHtml(rupiah(summary.masuk))}</div>
    </div>
    <div class="card">
      <div class="label">Laba Kotor Jual</div>
      <div class="val" style="color:#0d9488;">${escapeHtml(rupiah(labaKotorBulan))}</div>
    </div>
    <div class="card">
      <div class="label">Grosir &amp; Biaya</div>
      <div class="val" style="color:#e11d48;">${escapeHtml(rupiah(summary.biaya))}</div>
    </div>
    <div class="card">
      <div class="label">Tabungan Owner</div>
      <div class="val" style="color:#2563eb;">${escapeHtml(rupiah(summary.tabungan))}</div>
    </div>
    <div class="card">
      <div class="label">Sisa Arus Kas</div>
      <div class="val">${escapeHtml(rupiah(summary.bersih))}</div>
    </div>
  </div>

  <div class="chart-box">
    <div class="chart-title">Mini-Diagram Perbandingan ${monthLabel} ${selectedYear}</div>
    <div class="bar-row">
      <span>Omzet &amp; Masuk</span>
      <div class="bar-track"><div class="bar-fill" style="width:${pct(summary.masuk)}%;background:#10b981;"></div></div>
      <span class="bar-val" style="color:#059669;">${escapeHtml(rupiah(summary.masuk))}</span>
    </div>
    <div class="bar-row">
      <span>Laba Kotor Penjualan</span>
      <div class="bar-track"><div class="bar-fill" style="width:${pct(labaKotorBulan)}%;background:#14b8a6;"></div></div>
      <span class="bar-val" style="color:#0d9488;">${escapeHtml(rupiah(labaKotorBulan))}</span>
    </div>
    <div class="bar-row">
      <span>Grosir &amp; Biaya</span>
      <div class="bar-track"><div class="bar-fill" style="width:${pct(summary.biaya)}%;background:#f43f5e;"></div></div>
      <span class="bar-val" style="color:#e11d48;">${escapeHtml(rupiah(summary.biaya))}</span>
    </div>
    <div class="bar-row">
      <span>Tabungan Owner</span>
      <div class="bar-track"><div class="bar-fill" style="width:${pct(summary.tabungan)}%;background:#3b82f6;"></div></div>
      <span class="bar-val" style="color:#2563eb;">${escapeHtml(rupiah(summary.tabungan))}</span>
    </div>
  </div>

  <h2>Posisi Saldo Dompet Saat Ini (Total Tabungan: ${escapeHtml(rupiah(totalSavings))})</h2>
  <div class="wallet-grid">${walletsHtml}</div>

  <h2>Rincian Transaksi ${monthLabel} ${selectedYear} (${monthRows.length} catatan)</h2>
  <table>
    <thead>
      <tr>
        <th style="width:92px;">Tanggal</th>
        <th style="width:76px;">Jenis</th>
        <th>Kategori &amp; Catatan</th>
        <th style="width:130px;">Dompet</th>
        <th style="width:110px;text-align:right;">Nominal</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>

  <div class="footer">
    <span>Dokumen dihasilkan otomatis dari KasirKu Pro</span>
    <span>${escapeHtml(namaToko)} · ${monthLabel} ${selectedYear}</span>
  </div>

  <script>
    window.onload = function () {
      window.focus();
      setTimeout(function () { window.print(); }, 250);
    };
  </script>
</body>
</html>`);
    win.document.close();
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 pt-4 pb-28 lg:px-7 lg:py-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-blue-600">
            Dashboard Keuangan Owner
          </p>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            Keuangan &amp; Arus Kas Toko
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Terintegrasi otomatis dengan penjualan kasir, pelunasan kasbon, dan belanja stok grosir.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            onClick={() => openModalWithType("Expenses")}
            className="btn-press h-10 rounded-xl bg-rose-600 text-xs font-extrabold text-white shadow-2xs hover:bg-rose-700"
          >
            <Plus className="mr-1.5 h-4 w-4" /> Catat Biaya / Gaji
          </Button>
          <Button
            onClick={() => {
              setOpeningForm({
                tanggal: todayISO(),
                dompet: "Laci Tunai",
                nominal: 0,
                catatan: "Saldo awal toko",
              });
              setOpenOpening(true);
            }}
            variant="outline"
            className="btn-press h-10 rounded-xl border-emerald-200 bg-emerald-50/70 text-xs font-extrabold text-emerald-700 hover:bg-emerald-100"
          >
            <Wallet className="mr-1.5 h-4 w-4" /> Saldo Awal
          </Button>
          <Button
            onClick={() => openModalWithType("Transfer")}
            variant="outline"
            className="btn-press h-10 rounded-xl border-slate-200 bg-white text-xs font-extrabold text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeftRight className="mr-1.5 h-4 w-4 text-blue-600" /> Pindah Saldo
          </Button>
          <Button
            onClick={() => openModalWithType("Savings")}
            variant="outline"
            className="btn-press h-10 rounded-xl border-blue-200 bg-blue-50/70 text-xs font-extrabold text-blue-700 hover:bg-blue-100"
          >
            <PiggyBank className="mr-1.5 h-4 w-4" /> Sisihkan Tabungan
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {walletStats.map((w) => (
          <div key={w.dompet} className="card-modern p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                {w.dompet}
              </span>
              <div className="grid h-8 w-8 place-items-center rounded-xl bg-blue-50 text-blue-600">
                {w.dompet === "Laci Tunai" ? (
                  <Wallet className="h-4 w-4" />
                ) : (
                  <Landmark className="h-4 w-4" />
                )}
              </div>
            </div>
            <p
              className={`mt-2 font-mono-code text-2xl font-extrabold ${
                w.saldo >= 0 ? "text-slate-900" : "text-rose-600"
              }`}
            >
              {rupiah(w.saldo)}
            </p>
            <div className="mt-3 flex justify-between border-t border-slate-100 pt-2.5 text-[11px] font-semibold">
              <span className="text-emerald-600">Masuk: {rupiah(w.masuk)}</span>
              <span className="text-rose-600">Keluar: {rupiah(w.keluar)}</span>
            </div>
          </div>
        ))}
      </div>

      <div className="card-modern p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <div className="grid h-8 w-8 place-items-center rounded-xl bg-blue-50 text-blue-600">
                <PiggyBank className="h-4 w-4" />
              </div>
              <h2 className="text-base font-extrabold text-slate-900">
                Kantong Tabungan &amp; Laba Ditahan Owner
              </h2>
            </div>
            <p className="mt-1.5 font-mono-code text-2xl font-extrabold text-blue-700">
              {rupiah(totalSavings)}
            </p>
          </div>
          {totalSavings > 0 && (
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                const firstFilled = potStats.find((p) => p.total > 0)?.nama || SAVINGS_POTS[0];
                setWithdrawForm({
                  tanggal: todayISO(),
                  pot: firstFilled,
                  dompetTujuan: "Laci Tunai",
                  nominal: 0,
                  catatan: "",
                });
                setOpenWithdraw(true);
              }}
              className="btn-press h-9 rounded-xl border-blue-200 bg-blue-50 text-xs font-extrabold text-blue-700 hover:bg-blue-100"
            >
              <ArrowDownToLine className="mr-1.5 h-3.5 w-3.5" /> Tarik Tabungan
            </Button>
          )}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          {potStats.map((p) => (
            <div
              key={p.nama}
              className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3"
            >
              <p className="truncate text-xs font-bold text-slate-600">{p.nama}</p>
              <p className="mt-1 font-mono-code text-sm font-extrabold text-slate-900">
                {rupiah(Math.max(0, p.total))}
              </p>
            </div>
          ))}
        </div>
      </div>

      <div className="card-modern space-y-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold text-slate-900">
              Matriks Laporan Keuangan Tahunan ({selectedYear})
            </h2>
            <p className="text-xs text-slate-500">
              Visualisasi &amp; rekap arus kas bersih per bulan sepanjang tahun.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(Number(e.target.value))}
              className="h-9 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-extrabold text-slate-800 focus:border-blue-600 focus:outline-none"
            >
              {MONTHS_FULL_ID.map((m, idx) => (
                <option key={m} value={idx}>
                  {m}
                </option>
              ))}
            </select>
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="h-9 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-extrabold text-slate-800 focus:border-blue-600 focus:outline-none"
            >
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
            <Button
              type="button"
              onClick={exportMonthlyPDF}
              className="btn-press h-9 rounded-xl bg-slate-900 text-xs font-extrabold text-white hover:bg-slate-800"
            >
              <FileText className="mr-1.5 h-3.5 w-3.5 text-blue-400" /> Unduh PDF ({MONTHS_ID[selectedMonth]})
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={exportCSV}
              className="btn-press h-9 rounded-xl border-slate-200 text-xs font-bold"
            >
              <Download className="mr-1.5 h-3.5 w-3.5 text-blue-600" /> CSV
            </Button>
          </div>
        </div>

        <AnnualCashflowChart rows={annualRows} year={selectedYear} />

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/90 text-[11px] font-extrabold uppercase text-slate-500">
                <th className="px-3 py-2.5">Bulan</th>
                <th className="px-3 py-2.5 text-right">Omzet &amp; Masuk</th>
                <th className="px-3 py-2.5 text-right">Grosir &amp; Biaya</th>
                <th className="px-3 py-2.5 text-right">Tabungan Owner</th>
                <th className="px-3 py-2.5 text-right">Sisa Arus Kas</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {annualRows.map((r, idx) => (
                <tr
                  key={r.bulan}
                  onClick={() => setSelectedMonth(idx)}
                  className={`cursor-pointer transition-colors hover:bg-slate-50/70 ${
                    idx === selectedMonth ? "bg-blue-50/50" : ""
                  }`}
                >
                  <td className="px-3 py-2.5 font-bold text-slate-800">
                    {r.bulan} {selectedYear}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono-code font-semibold text-emerald-600">
                    {rupiah(r.masuk)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono-code font-semibold text-rose-600">
                    {rupiah(r.biaya)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono-code font-semibold text-blue-600">
                    {rupiah(r.tabungan)}
                  </td>
                  <td
                    className={`px-3 py-2.5 text-right font-mono-code font-extrabold ${
                      r.bersih >= 0 ? "text-slate-900" : "text-rose-700"
                    }`}
                  >
                    {rupiah(r.bersih)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-slate-200 bg-slate-100/80 text-xs font-extrabold">
                <td className="px-3 py-3 text-slate-900">TOTAL {selectedYear}</td>
                <td className="px-3 py-3 text-right font-mono-code text-emerald-700">
                  {rupiah(annualTotals.masuk)}
                </td>
                <td className="px-3 py-3 text-right font-mono-code text-rose-700">
                  {rupiah(annualTotals.biaya)}
                </td>
                <td className="px-3 py-3 text-right font-mono-code text-blue-700">
                  {rupiah(annualTotals.tabungan)}
                </td>
                <td
                  className={`px-3 py-3 text-right font-mono-code ${
                    annualTotals.bersih >= 0 ? "text-slate-900" : "text-rose-700"
                  }`}
                >
                  {rupiah(annualTotals.bersih)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      <div className="card-modern p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-extrabold text-slate-900">Riwayat Arus Kas Terbaru</h2>
          <Button
            size="sm"
            variant="outline"
            onClick={() => openModalWithType("Income")}
            className="btn-press h-8 rounded-lg border-blue-200 bg-blue-50/60 text-xs font-bold text-blue-700 hover:bg-blue-100"
          >
            + Pemasukan Lain
          </Button>
        </div>

        <div className="mt-3 divide-y divide-slate-100">
          {ledger.slice(0, 25).map((r) => (
            <div key={r.id} className="flex items-center justify-between gap-2 py-2.5 text-xs">
              <div className="min-w-0">
                <p className="truncate font-bold text-slate-800">
                  {r.kategori}{" "}
                  <span className="font-normal text-slate-500">
                    ({r.jenis === "Transfer" ? `${r.dompet} -> ${r.dompetTujuan}` : r.dompet})
                  </span>
                </p>
                <p className="truncate text-[11px] text-slate-500">
                  {tanggalID(r.tanggal)} {r.catatan ? `· ${r.catatan}` : ""}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <span
                  className={`font-mono-code font-extrabold ${
                    r.jenis === "Income" || r.jenis === "Opening"
                      ? "text-emerald-600"
                      : r.jenis === "Transfer" || r.jenis === "Shift"
                      ? "text-slate-500"
                      : r.jenis === "Savings"
                      ? "text-blue-600"
                      : "text-rose-600"
                  }`}
                >
                  {r.jenis === "Income" || r.jenis === "Opening"
                    ? "+"
                    : r.jenis === "Expenses"
                    ? "-"
                    : ""}
                  {rupiah(Math.abs(r.nominal))}
                </span>
                {!r.auto && (
                  <button
                    type="button"
                    onClick={() => handleDeleteManual(r.id)}
                    title="Hapus catatan"
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
          {!ledger.length && (
            <p className="py-8 text-center text-xs text-slate-500">
              {loading ? "Memuat catatan keuangan..." : "Belum ada catatan transaksi."}
            </p>
          )}
        </div>
      </div>

      <Dialog open={openAdd} onOpenChange={setOpenAdd}>
        <DialogContent className="rounded-3xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-extrabold">Catat Transaksi Keuangan Owner</DialogTitle>
            <DialogDescription className="text-xs">
              Catat pengeluaran operasional, pemasukan tambahan, transfer antar dompet, atau tabungan owner.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveEntry} className="space-y-3">
            <div className="grid grid-cols-4 gap-1.5">
              {[
                { id: "Expenses", label: "Biaya", icon: TrendingDown },
                { id: "Income", label: "Masuk", icon: TrendingUp },
                { id: "Transfer", label: "Transfer", icon: ArrowLeftRight },
                { id: "Savings", label: "Tabungan", icon: PiggyBank },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() =>
                    setForm({
                      ...form,
                      jenis: t.id,
                      kategori:
                        t.id === "Income"
                          ? INCOME_CATS[0]
                          : t.id === "Savings"
                          ? SAVINGS_POTS[0]
                          : t.id === "Transfer"
                          ? "Transfer"
                          : EXPENSE_CATS[0],
                    })
                  }
                  className={`btn-press flex h-12 flex-col items-center justify-center gap-0.5 rounded-xl border text-[11px] font-extrabold transition-all ${
                    form.jenis === t.id
                      ? "border-blue-600 bg-blue-600 text-white shadow-2xs"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <t.icon className="h-3.5 w-3.5" />
                  {t.label}
                </button>
              ))}
            </div>

            {form.jenis !== "Transfer" && (
              <div className="space-y-1">
                <Label className="text-xs font-bold">
                  {form.jenis === "Savings" ? "Pos Tabungan Tujuan" : "Kategori"}
                </Label>
                <select
                  value={form.kategori}
                  onChange={(e) => setForm({ ...form, kategori: e.target.value })}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold focus:border-blue-600 focus:outline-none"
                >
                  {(form.jenis === "Income"
                    ? INCOME_CATS
                    : form.jenis === "Savings"
                    ? SAVINGS_POTS
                    : EXPENSE_CATS
                  ).map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                  {form.jenis === "Expenses" && form.kategori === "Belanja Stok Grosir" && (
                  <p className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-2 text-[11px] font-semibold text-amber-800">
                    Pembelian dari menu <b>Barang Masuk</b> sudah otomatis memotong Laci Tunai. Jangan catat ulang di sini agar kas tidak terpotong dua kali.
                  </p>
                )}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label className="text-xs font-bold">
                  {form.jenis === "Transfer"
                    ? "Dari Dompet"
                    : form.jenis === "Savings"
                    ? "Potong dari Dompet"
                    : form.jenis === "Income"
                    ? "Masuk ke Dompet"
                    : "Bayar dari Dompet"}
                </Label>
                <select
                  value={form.dompet}
                  onChange={(e) => setForm({ ...form, dompet: e.target.value })}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold focus:border-blue-600 focus:outline-none"
                >
                  {STORE_WALLETS.map((w) => (
                    <option key={w} value={w}>
                      {w}
                    </option>
                  ))}
                </select>
              </div>

              {form.jenis === "Transfer" ? (
                <div className="space-y-1">
                  <Label className="text-xs font-bold">Ke Dompet</Label>
                  <select
                    value={form.dompetTujuan}
                    onChange={(e) => setForm({ ...form, dompetTujuan: e.target.value })}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold focus:border-blue-600 focus:outline-none"
                  >
                    {STORE_WALLETS.map((w) => (
                      <option key={w} value={w}>
                        {w}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="space-y-1">
                  <Label className="text-xs font-bold">Tanggal</Label>
                  <Input
                    type="date"
                    value={form.tanggal}
                    onChange={(e) => setForm({ ...form, tanggal: e.target.value })}
                    className="h-10 bg-white"
                  />
                </div>
              )}
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-bold">Nominal (Rp)</Label>
              <Input
                inputMode="numeric"
                placeholder="0"
                value={form.nominal ? form.nominal.toLocaleString("id-ID") : ""}
                onChange={(e) => handleMoneyChange(e, (num) => setForm({ ...form, nominal: num }))}
                className="h-11 font-mono-code text-base font-extrabold"
                required
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-bold">Catatan (opsional)</Label>
              <Input
                placeholder="Contoh: Setor uang laci ke BRI / Bayar listrik toko"
                value={form.catatan}
                onChange={(e) => setForm({ ...form, catatan: e.target.value })}
                className="h-10 bg-white"
              />
            </div>

            <Button
              type="submit"
              disabled={saving}
              className="btn-press h-11 w-full rounded-xl bg-blue-600 font-extrabold text-white hover:bg-blue-700"
            >
              {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Simpan Catatan Keuangan
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={openOpening} onOpenChange={setOpenOpening}>
        <DialogContent className="rounded-3xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-extrabold">Input Saldo Awal Dompet</DialogTitle>
            <DialogDescription className="text-xs">
              Menambah saldo awal dompet tanpa mengubah perhitungan omzet &amp; laba bulanan.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveOpening} className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label className="text-xs font-bold">Pilih Dompet</Label>
                <select
                  value={openingForm.dompet}
                  onChange={(e) => setOpeningForm({ ...openingForm, dompet: e.target.value })}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold focus:border-emerald-600 focus:outline-none"
                >
                  {STORE_WALLETS.map((w) => (
                    <option key={w} value={w}>
                      {w}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-bold">Tanggal</Label>
                <Input
                  type="date"
                  value={openingForm.tanggal}
                  onChange={(e) => setOpeningForm({ ...openingForm, tanggal: e.target.value })}
                  className="h-10 bg-white"
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-bold">Nominal Saldo Awal (Rp)</Label>
              <Input
                inputMode="numeric"
                placeholder="0"
                value={openingForm.nominal ? openingForm.nominal.toLocaleString("id-ID") : ""}
                onChange={(e) =>
                  handleMoneyChange(e, (num) => setOpeningForm({ ...openingForm, nominal: num }))
                }
                className="h-11 font-mono-code text-base font-extrabold"
                required
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-bold">Catatan (opsional)</Label>
              <Input
                placeholder="Contoh: Uang modal awal di laci"
                value={openingForm.catatan}
                onChange={(e) => setOpeningForm({ ...openingForm, catatan: e.target.value })}
                className="h-10 bg-white"
              />
            </div>

            <Button
              type="submit"
              disabled={saving}
              className="btn-press h-11 w-full rounded-xl bg-emerald-600 font-extrabold text-white hover:bg-emerald-700"
            >
              {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Simpan Saldo Awal
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={openWithdraw} onOpenChange={setOpenWithdraw}>
        <DialogContent className="rounded-3xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-extrabold">Tarik Dana Tabungan Owner</DialogTitle>
            <DialogDescription className="text-xs">
              Dana yang ditarik akan mengurangi kantong tabungan dan menambah kembali saldo dompet operasional.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleWithdrawSavings} className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs font-bold">Dari Kantong Tabungan</Label>
              <select
                value={withdrawForm.pot}
                onChange={(e) => setWithdrawForm({ ...withdrawForm, pot: e.target.value })}
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold focus:border-blue-600 focus:outline-none"
              >
                {potStats.map((p) => (
                  <option key={p.nama} value={p.nama}>
                    {p.nama} ({rupiah(Math.max(0, p.total))})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label className="text-xs font-bold">Masuk ke Dompet</Label>
                <select
                  value={withdrawForm.dompetTujuan}
                  onChange={(e) =>
                    setWithdrawForm({ ...withdrawForm, dompetTujuan: e.target.value })
                  }
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold focus:border-blue-600 focus:outline-none"
                >
                  {STORE_WALLETS.map((w) => (
                    <option key={w} value={w}>
                      {w}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-bold">Tanggal</Label>
                <Input
                  type="date"
                  value={withdrawForm.tanggal}
                  onChange={(e) => setWithdrawForm({ ...withdrawForm, tanggal: e.target.value })}
                  className="h-10 bg-white"
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-bold">Nominal Penarikan (Rp)</Label>
              <Input
                inputMode="numeric"
                placeholder="0"
                value={withdrawForm.nominal ? withdrawForm.nominal.toLocaleString("id-ID") : ""}
                onChange={(e) =>
                  handleMoneyChange(e, (num) => setWithdrawForm({ ...withdrawForm, nominal: num }))
                }
                className="h-11 font-mono-code text-base font-extrabold"
                required
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-bold">Catatan (opsional)</Label>
              <Input
                placeholder="Contoh: Ambil modal grosir barang"
                value={withdrawForm.catatan}
                onChange={(e) => setWithdrawForm({ ...withdrawForm, catatan: e.target.value })}
                className="h-10 bg-white"
              />
            </div>

            <Button
              type="submit"
              disabled={saving}
              className="btn-press h-11 w-full rounded-xl bg-blue-600 font-extrabold text-white hover:bg-blue-700"
            >
              {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Konfirmasi Tarik Tabungan
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
