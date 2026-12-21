import { useEffect, useState } from "react";
import { toast } from "sonner";
import { MessageCircle, Lock, History, Bluetooth, Smartphone } from "lucide-react";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Button } from "../ui/button";
import { useData } from "../../context/DataContext";
import { rupiah, todayISO, tglID, waLink, waNumber } from "../../lib/format";
import { printBluetooth, printRawBT } from "../../lib/receipt";

const KEY = (d) => `kasir_closing_${d}`;
const toNum = (v) => Number(String(v).replace(/\D/g, "")) || 0;
const sumBy = (arr, f) => arr.reduce((a, x) => a + (Number(f(x)) || 0), 0);
const onDate = (t, d) => t && new Date(t).toLocaleDateString("sv-SE") === d;

const Row = ({ label, value, testid, bold, sign }) => (
  <div className={`flex justify-between py-1.5 text-sm ${bold ? "font-extrabold" : ""}`}>
    <span className={bold ? "" : "text-slate-600"}>{label}</span>
    <span data-testid={testid} className="font-mono font-bold">{sign}{rupiah(value)}</span>
  </div>
);

const MoneyInput = ({ testid, label, value, onChange }) => (
  <div className="space-y-1">
    <Label className="text-xs font-bold uppercase tracking-wider text-slate-500">{label}</Label>
    <Input data-testid={testid} inputMode="numeric" className="h-11 font-mono font-bold" value={value ? value.toLocaleString("id-ID") : ""} placeholder="0" onChange={(e) => onChange(toNum(e.target.value))} />
  </div>
);

export default function ClosingTab() {
  const { penjualan, kasbon, pembelian, keuangan = [], settings, setSettings } = useData();
  const [tgl, setTgl] = useState(todayISO());
  const [f, setF] = useState({ modalAwal: 0, pengeluaran: 0, uangFisik: 0, catatan: "" });
  const [owner, setOwner] = useState(settings.noPemilik || "");

  useEffect(() => {
    setF({ modalAwal: 0, pengeluaran: 0, uangFisik: 0, uangFisikDiisi: false, catatan: "", ...JSON.parse(localStorage.getItem(KEY(tgl)) || "{}") });
  }, [tgl]);

  const set = (k) => (v) => {
    const next = { ...f, [k]: v };
    setF(next);
    localStorage.setItem(KEY(tgl), JSON.stringify(next));
  };

  const shiftLogs = keuangan.filter(
    (k) => k.kategori === "Rekap Tutup Shift" && (onDate(k.tanggal, tgl) || String(k.tanggal || "").slice(0, 10) === tgl)
  );
  const sales = penjualan.filter((s) => onDate(s.tanggal, tgl));
  const by = (m) => sumBy(sales.filter((s) => s.metodeBayar === m), (s) => s.total);
  const ks = sales.filter((s) => s.metodeBayar === "Kasbon");
  const tunai = by("Tunai"), qris = by("QRIS"), transfer = by("Transfer");
  const dp = sumBy(ks, (s) => s.dp);
  const cicilan = sumBy(kasbon.flatMap((k) => (k.riwayatBayar || []).filter((r) => r.ket !== "DP" && r.tanggal !== k.tanggal)).filter((r) => onDate(r.tanggal, tgl)), (r) => r.jumlah);
  const kasbonBaru = sumBy(ks, (s) => s.total - (Number(s.dp) || 0));
  const omzet = sumBy(sales, (s) => s.total);
  const laba = sumBy(sales, (s) => s.labaKotor);
  const kulakan = sumBy(pembelian.filter((b) => onDate(b.tanggal, tgl)), (b) => b.total);
  const laci = f.modalAwal + tunai + dp + cicilan - f.pengeluaran;
  const counted = f.uangFisik !== null && f.uangFisik !== undefined && f.uangFisikDiisi;
  const selisih = counted ? f.uangFisik - laci : 0;

  const msg = [
    `*TUTUP KASIR - ${settings.namaToko}*`, `Tanggal: ${tglID(tgl)}`, "------------------------------",
    `Jumlah transaksi: ${sales.length}`, `Omzet: ${rupiah(omzet)}`, `Estimasi laba kotor: ${rupiah(laba)}`, "",
    "*Penerimaan*", `Tunai: ${rupiah(tunai)}`, `QRIS: ${rupiah(qris)}`, `Transfer: ${rupiah(transfer)}`, `DP kasbon: ${rupiah(dp)}`, `Cicilan kasbon: ${rupiah(cicilan)}`,
    `Kasbon baru (belum dibayar): ${rupiah(kasbonBaru)}`, "",
    "*Laci Kas*", `Modal awal: ${rupiah(f.modalAwal)}`, `Pengeluaran: -${rupiah(f.pengeluaran)}`, `*Uang tunai di laci (sistem): ${rupiah(laci)}*`,
    f.uangFisikDiisi ? `Uang fisik dihitung: ${rupiah(f.uangFisik)}` : "", f.uangFisikDiisi ? `Selisih: ${selisih >= 0 ? "+" : "-"}${rupiah(Math.abs(selisih))}` : "",
    kulakan ? `\nKulakan/barang masuk hari ini: ${rupiah(kulakan)}` : "", f.catatan ? `\nCatatan: ${f.catatan}` : "",
  ].filter((x) => x !== "").join("\n");

  const send = () => {
    if (!waNumber(owner)) return toast.error("Isi nomor WhatsApp pemilik");
    setSettings({ ...settings, noPemilik: owner });
    window.open(waLink(owner, msg), "_blank");
  };

  const printShiftLog = async (log, viaRawBt = false) => {
    const text = [
      (settings.namaToko || "KASIRKU PRO").toUpperCase(),
      "REKAP TUTUP SHIFT KASIR",
      "--------------------------------",
      `Tanggal: ${tglID(tgl)}`,
      `Aktual Laci: ${rupiah(log.nominal)}`,
      log.catatan || "",
      "--------------------------------\n\n\n",
    ].join("\n");
    const bytes = new TextEncoder().encode(text);
    try {
      if (viaRawBt) printRawBT(bytes);
      else {
        await printBluetooth(bytes);
        toast.success("Struk shift dicetak");
      }
    } catch (e) {
      toast.error("Gagal cetak: " + (e?.message || e));
    }
  };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <Label className="text-xs font-bold uppercase tracking-wider text-slate-500">Tanggal Tutup Kasir</Label>
          <Input data-testid="closing-date-input" type="date" className="h-11 w-44 font-mono" value={tgl} onChange={(e) => setTgl(e.target.value || todayISO())} />
        </div>
        <p className="text-sm text-slate-500"><b data-testid="closing-trx-count">{sales.length}</b> transaksi · omzet <b data-testid="closing-revenue" className="font-mono text-slate-900">{rupiah(omzet)}</b> · laba <b className="font-mono text-slate-900">{rupiah(laba)}</b></p>
      </div>

      {shiftLogs.length > 0 && (
        <div className="space-y-2 rounded-3xl border border-blue-200 bg-blue-50/60 p-4">
          <p className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-blue-900">
            <History className="h-4 w-4 text-blue-600" /> Riwayat Tutup Kasir dari Layar POS ({shiftLogs.length})
          </p>
          <div className="space-y-2">
            {shiftLogs.map((log) => (
              <div key={log.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-blue-100 bg-white p-3 text-xs">
                <div className="min-w-0 flex-1">
                  <p className="font-extrabold text-slate-900">Kas Aktual Laci: <span className="font-mono-code text-blue-700">{rupiah(log.nominal)}</span></p>
                  <p className="mt-0.5 text-[11px] text-slate-600">{log.catatan}</p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button type="button" onClick={() => printShiftLog(log, false)} className="btn-press inline-flex items-center gap-1 rounded-xl bg-slate-900 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-slate-800">
                    <Bluetooth className="h-3 w-3 text-blue-400" /> Cetak 58mm
                  </button>
                  <button type="button" onClick={() => printShiftLog(log, true)} className="btn-press inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-100">
                    <Smartphone className="h-3 w-3 text-blue-600" /> RawBT
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-3xl border bg-white p-5">
          <h3 className="mb-1 font-extrabold">Penerimaan</h3>
          <div className="divide-y">
            <Row label="Tunai" value={tunai} testid="closing-tunai" />
            <Row label="QRIS" value={qris} testid="closing-qris" />
            <Row label="Transfer" value={transfer} testid="closing-transfer" />
            <Row label="DP Kasbon (tunai)" value={dp} testid="closing-dp" />
            <Row label="Cicilan Kasbon (tunai)" value={cicilan} testid="closing-cicilan" />
            <Row label="Kasbon baru (belum dibayar)" value={kasbonBaru} testid="closing-kasbon-new" />
          </div>
        </div>
        <div className="space-y-3 rounded-3xl border bg-white p-5">
          <h3 className="font-extrabold">Laci Kas</h3>
          <div className="grid grid-cols-2 gap-2">
            <MoneyInput testid="closing-opening-cash-input" label="Modal Awal Laci" value={f.modalAwal} onChange={set("modalAwal")} />
            <MoneyInput testid="closing-expense-input" label="Pengeluaran Kas" value={f.pengeluaran} onChange={set("pengeluaran")} />
          </div>
          <div className="rounded-2xl bg-green-50 p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-green-800">Uang Tunai di Laci (Sistem)</p>
            <p data-testid="closing-drawer-cash" className="font-mono text-3xl font-extrabold text-green-800">{rupiah(laci)}</p>
            <p className="text-[11px] text-green-900/70">Modal awal + tunai + DP + cicilan − pengeluaran</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-bold uppercase tracking-wider text-slate-500">Uang Fisik Dihitung (opsional)</Label>
            <Input data-testid="closing-counted-cash-input" inputMode="numeric" className="h-11 font-mono font-bold" placeholder="Belum dihitung"
              value={f.uangFisikDiisi ? f.uangFisik.toLocaleString("id-ID") : ""}
              onChange={(e) => { const v = e.target.value.trim(); const next = { ...f, uangFisik: toNum(v), uangFisikDiisi: v !== "" }; setF(next); localStorage.setItem(KEY(tgl), JSON.stringify(next)); }} />
          </div>
          {counted && (
            <p data-testid="closing-difference" className={`rounded-xl px-3 py-2 text-sm font-bold ${selisih === 0 ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"}`}>
              Selisih: {selisih >= 0 ? "+" : "−"}{rupiah(Math.abs(selisih))} {selisih === 0 ? "(cocok)" : selisih > 0 ? "(lebih)" : "(kurang)"}
            </p>
          )}
          <Input data-testid="closing-note-input" className="h-11" placeholder="Catatan (opsional)" value={f.catatan} onChange={(e) => set("catatan")(e.target.value)} />
        </div>
      </div>
      {kulakan > 0 && <p data-testid="closing-purchase-info" className="text-sm text-slate-500">Kulakan/barang masuk tanggal ini: <b className="font-mono">{rupiah(kulakan)}</b> (tidak mengurangi laci kecuali dicatat sebagai pengeluaran).</p>}
      <div className="flex flex-col gap-2 rounded-3xl bg-slate-900 p-4 sm:flex-row">
        <Input data-testid="closing-owner-phone-input" inputMode="tel" className="h-12 border-slate-700 bg-slate-800 text-white placeholder:text-slate-400" placeholder="No WhatsApp pemilik" value={owner} onChange={(e) => setOwner(e.target.value)} />
        <Button data-testid="closing-send-whatsapp-button" className="h-12 shrink-0 bg-[#25D366] font-bold text-white hover:bg-[#1fb857]" onClick={send}>
          <Lock className="mr-1.5 h-4 w-4" /><MessageCircle className="mr-1.5 h-4 w-4" /> Kirim Tutup Kasir ke Pemilik
        </Button>
      </div>
    </div>
  );
}
