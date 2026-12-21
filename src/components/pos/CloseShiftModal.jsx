import { useMemo, useState } from "react";
import { Lock, Calculator, CheckCircle2, AlertTriangle, Bluetooth, Smartphone } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../ui/dialog";
import { Input } from "../ui/input";
import { useData } from "../../context/DataContext";
import { rupiah } from "../../lib/format";
import { printBluetooth, printRawBT } from "../../lib/receipt";
import { toast } from "sonner";

function buildShiftReceiptText(report, settings) {
  const line = "--------------------------------";
  const toko = (settings?.namaToko || "KASIRKU PRO").toUpperCase();
  return [
    toko,
    "LAPORAN TUTUP KASIR (SHIFT)",
    line,
    `Tanggal  : ${report.tanggal}`,
    `Kasir    : ${report.namaKasir}`,
    `Transaksi: ${report.trxCount} nota`,
    line,
    `Modal Awal   : ${rupiah(report.awal)}`,
    `Jual Tunai   : ${rupiah(report.tunaiSales)}`,
    `Non-Tunai    : ${rupiah(report.nonTunaiSales)}`,
    `Keluar Laci  : -${rupiah(report.keluarLaci)}`,
    line,
    `Kas Sistem   : ${rupiah(report.kasSistem)}`,
    `Kas Aktual   : ${rupiah(report.aktual)}`,
    `Selisih      : ${rupiah(report.selisih)}`,
    report.catatan ? `Catatan: ${report.catatan}` : "",
    line,
    "Dicetak otomatis oleh sistem\n\n\n",
  ]
    .filter(Boolean)
    .join("\n");
}

export default function CloseShiftModal({ open, onOpenChange, penjualan = [], keuangan = [], onSave }) {
  const { settings } = useData();
  const [namaKasir, setNamaKasir] = useState("Kasir Shift 1");
  const [modalAwal, setModalAwal] = useState("");
  const [kasAktual, setKasAktual] = useState("");
  const [catatan, setCatatan] = useState("");
  const [saving, setSaving] = useState(false);
  const [doneReport, setDoneReport] = useState(null);
  const summary = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    const salesToday = penjualan.filter((s) => String(s.tanggal || "").slice(0, 10) === today);

    const tunaiSales = salesToday
      .filter((s) => s.metodeBayar === "Tunai")
      .reduce((sum, s) => sum + (Number(s.total) || 0), 0);

    const dpKasbon = salesToday
      .filter((s) => s.metodeBayar === "Kasbon")
      .reduce((sum, s) => sum + (Number(s.dp) || 0), 0);

    const nonTunaiSales = salesToday
      .filter((s) => s.metodeBayar !== "Tunai" && s.metodeBayar !== "Kasbon")
      .reduce((sum, s) => sum + (Number(s.total) || 0), 0);

    const keluarLaci = keuangan
      .filter((f) => String(f.tanggal || "").slice(0, 10) === today && f.jenis === "Expenses" && f.dompet === "Laci Tunai")
      .reduce((sum, f) => sum + (Number(f.nominal) || 0), 0);

    const awal = Number(modalAwal) || 0;
    const kasSistem = awal + tunaiSales + dpKasbon - keluarLaci;
    const aktual = kasAktual === "" ? null : Number(kasAktual) || 0;
    const selisih = aktual === null ? 0 : aktual - kasSistem;

    return {
      today,
      trxCount: salesToday.length,
      tunaiSales: tunaiSales + dpKasbon,
      nonTunaiSales,
      keluarLaci,
      awal,
      kasSistem,
      aktual,
      selisih,
    };
  }, [penjualan, keuangan, modalAwal, kasAktual]);

  const handleConfirm = async (e) => {
    e.preventDefault();
    if (kasAktual === "") return toast.warning("Masukkan nominal Kas Akhir Aktual di laci!");
    setSaving(true);
    try {
      const report = { ...summary, namaKasir, catatan: catatan.trim(), tanggal: summary.today };
      await onSave({
        id: "SHIFT-" + Date.now(),
        tanggal: summary.today,
        jenis: "Income",
        kategori: "Rekap Tutup Shift",
        dompet: "Laci Tunai",
        dompetTujuan: "",
        nominal: summary.aktual,
        catatan: `[${namaKasir}] Sistem: ${rupiah(summary.kasSistem)} | Aktual: ${rupiah(summary.aktual)} | Selisih: ${rupiah(summary.selisih)}${catatan ? " • " + catatan : ""}`,
        dibuatPada: new Date().toISOString(),
      });
      setDoneReport(report);
      toast.success("Laporan Tutup Kasir berhasil disimpan!");
    } catch {
      toast.error("Gagal menyimpan laporan tutup kasir");
    } finally {
      setSaving(false);
    }
  };
  const handlePrintShift = async (viaRawBt = false) => {
    if (!doneReport) return;
    const bytes = new TextEncoder().encode(buildShiftReceiptText(doneReport, settings));
    try {
      if (viaRawBt) printRawBT(bytes);
      else {
        await printBluetooth(bytes);
        toast.success("Struk tutup kasir dicetak");
      }
    } catch (e) {
      toast.error("Gagal cetak: " + (e?.message || e));
    }
  };

  const resetAndClose = (val) => {
    if (!val) {
      setDoneReport(null);
      setKasAktual("");
      setCatatan("");
    }
    onOpenChange(val);
  };

  return (
    <Dialog open={open} onOpenChange={resetAndClose}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg font-extrabold text-slate-900">
            <Lock className="h-5 w-5 text-rose-600" />
            <span>Tutup Kasir &amp; Rekap Shift</span>
          </DialogTitle>
          <p className="text-xs font-medium text-slate-500">Sesi Aktif: {summary.today} ({summary.trxCount} transaksi)</p>
        </DialogHeader>

        {doneReport ? (
          <div className="space-y-3 text-sm">
            <pre className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 font-mono-code text-xs leading-relaxed text-slate-800 whitespace-pre-wrap">
              {buildShiftReceiptText(doneReport, settings)}
            </pre>
            <button type="button" onClick={() => handlePrintShift(false)} className="btn-press flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 font-extrabold text-white hover:bg-blue-700">
              <Bluetooth className="h-4 w-4" /> Cetak Struk Shift 58mm
            </button>
            <button type="button" onClick={() => handlePrintShift(true)} className="btn-press flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50">
              <Smartphone className="h-4 w-4 text-blue-600" /> Cetak via RawBT Android
            </button>
          </div>
        ) : (
          <form onSubmit={handleConfirm} className="space-y-3.5 text-sm">
            <div>
              <label className="text-xs font-bold text-slate-600">Nama Kasir Bertugas</label>
              <Input value={namaKasir} onChange={(e) => setNamaKasir(e.target.value)} className="mt-1 h-10 font-semibold" />
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">Ringkasan Kas Laci</p>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-600">Modal Awal Laci</span>
                <Input type="number" placeholder="0" value={modalAwal} onChange={(e) => setModalAwal(e.target.value)} className="h-8 w-36 bg-white text-right font-mono-code font-bold" />
              </div>
              <div className="flex justify-between text-slate-700">
                <span>Penjualan Tunai &amp; DP</span>
                <span className="font-mono-code font-bold text-emerald-700">+{rupiah(summary.tunaiSales)}</span>
              </div>
              <div className="flex justify-between text-slate-700">
                <span>Non-Tunai (QRIS / Transfer)</span>
                <span className="font-mono-code font-semibold text-blue-700">{rupiah(summary.nonTunaiSales)}</span>
              </div>
              <div className="flex justify-between text-slate-700">
                <span>Pengeluaran Laci Tunai</span>
                <span className="font-mono-code font-bold text-rose-600">-{rupiah(summary.keluarLaci)}</span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2 font-extrabold text-slate-900">
                <span>Kas Sistem (Seharusnya)</span>
                <span className="font-mono-code text-base text-blue-700">{rupiah(summary.kasSistem)}</span>
              </div>
            </div>

            <div>
              <label className="flex items-center gap-1.5 text-xs font-extrabold text-slate-800">
                <Calculator className="h-3.5 w-3.5 text-blue-600" /> Kas Akhir Aktual (Uang Fisik di Laci)
              </label>
              <Input type="number" required placeholder="Hitung uang fisik lalu masukkan angka..." value={kasAktual} onChange={(e) => setKasAktual(e.target.value)} className="mt-1 h-12 border-2 border-blue-600 font-mono-code text-lg font-extrabold text-slate-900" />
            </div>

            {summary.aktual !== null && (
              <div className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-xs font-extrabold ${summary.selisih === 0 ? "bg-emerald-50 text-emerald-800 border border-emerald-200" : "bg-amber-50 text-amber-800 border border-amber-200"}`}>
                <span className="flex items-center gap-1.5">
                  {summary.selisih === 0 ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : <AlertTriangle className="h-4 w-4 text-amber-600" />}
                  {summary.selisih === 0 ? "Kas Cocok (Balance)" : summary.selisih > 0 ? "Kelebihan Uang Laci" : "Selisih Kurang"}
                </span>
                <span className="font-mono-code text-sm">{rupiah(summary.selisih)}</span>
              </div>
            )}

            <div>
              <label className="text-xs font-bold text-slate-600">Catatan Shift (Opsional)</label>
              <Input placeholder="Contoh: Setor ke brankas owner..." value={catatan} onChange={(e) => setCatatan(e.target.value)} className="mt-1 h-10" />
            </div>

            <button type="submit" disabled={saving} className="btn-press flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-slate-900 font-extrabold text-white hover:bg-slate-800 disabled:opacity-50">
              <Lock className="h-4 w-4 text-rose-400" />
              <span>{saving ? "Menyimpan..." : "Tutup Kasir & Simpan Rekap"}</span>
            </button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
