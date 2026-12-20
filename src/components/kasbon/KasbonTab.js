import { useState } from "react";
import { toast } from "sonner";
import { HandCoins, MessageCircle, Loader2, AlertTriangle } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "../ui/dialog";
import { Input } from "../ui/input";
import { Button } from "../ui/button";
import { Switch } from "../ui/switch";
import { useData } from "../../context/DataContext";
import { rupiah, tanggalID, waLink, tglID, daysUntil } from "../../lib/format";
import { errMsg } from "../../lib/api";

const reminder = (k, toko) =>
  `Halo Bapak/Ibu ${k.namaPelanggan}, semoga sehat selalu.\n\nKami dari *${toko}* ingin mengingatkan dengan hormat mengenai catatan kasbon berikut:\n` +
  `- Tanggal: ${tanggalID(k.tanggal)}\n- Total belanja: ${rupiah(k.totalHutang)}\n- Sudah dibayar: ${rupiah(k.dibayar)}\n- *Sisa hutang: ${rupiah(k.sisaHutang)}*\n` +
  (k.jatuhTempo ? `- Jatuh tempo: *${tglID(k.jatuhTempo)}*${daysUntil(k.jatuhTempo) < 0 ? ` (sudah lewat ${-daysUntil(k.jatuhTempo)} hari)` : ""}\n` : "") +
  `\nMohon kesediaannya untuk melunasi saat ada kesempatan. Terima kasih banyak atas kepercayaannya berbelanja di tempat kami.`;

const DueBadge = ({ k }) => {
  if (!k.jatuhTempo || k.sisaHutang <= 0) return null;
  const d = daysUntil(k.jatuhTempo);
  const [cls, label] = d < 0 ? ["bg-red-600 text-white", `Lewat ${-d} hari`] : d === 0 ? ["bg-red-100 text-red-700", "Jatuh tempo hari ini"] : d <= 3 ? ["bg-amber-100 text-amber-800", `${d} hari lagi`] : ["bg-slate-100 text-slate-600", `Tempo ${tglID(k.jatuhTempo)}`];
  return <span data-testid={`kasbon-due-badge-${k.idKasbon}`} className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${cls}`}>{label}</span>;
};

const dueSort = (a, b) => {
  const da = a.jatuhTempo ? daysUntil(a.jatuhTempo) : Infinity;
  const db = b.jatuhTempo ? daysUntil(b.jatuhTempo) : Infinity;
  return (b.sisaHutang > 0) - (a.sisaHutang > 0) || da - db || new Date(b.tanggal) - new Date(a.tanggal);
};

const PayDialog = ({ k, onClose }) => {
  const { act } = useData();
  const [jml, setJml] = useState("");
  const [saving, setSaving] = useState(false);
  const submit = async (amount) => {
    const n = Number(amount) || 0;
    if (n <= 0) return toast.error("Jumlah bayar harus lebih dari 0");
    if (n > k.sisaHutang) return toast.error("Jumlah melebihi sisa hutang");
    setSaving(true);
    try {
      await act("payKasbon", { idKasbon: k.idKasbon, jumlahBayar: n });
      toast.success(n === k.sisaHutang ? "Kasbon lunas" : "Cicilan tercatat");
      onClose();
    } catch (e) {
      toast.error("Gagal mencatat: " + errMsg(e));
    } finally {
      setSaving(false);
    }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent data-testid="kasbon-pay-dialog" className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="font-extrabold">Catat Cicilan / Pelunasan</DialogTitle>
          <DialogDescription>{k.namaPelanggan} · sisa <b>{rupiah(k.sisaHutang)}</b></DialogDescription>
        </DialogHeader>
        <Input data-testid="kasbon-pay-amount-input" type="number" min="0" className="h-12 font-mono text-lg" placeholder="Jumlah bayar" value={jml} onChange={(e) => setJml(e.target.value)} />
        <div className="grid grid-cols-2 gap-2">
          <Button data-testid="kasbon-pay-full-button" variant="outline" className="h-12 font-bold" disabled={saving} onClick={() => submit(k.sisaHutang)}>Lunasi Semua</Button>
          <Button data-testid="kasbon-pay-submit-button" className="h-12 font-bold" disabled={saving} onClick={() => submit(jml)}>{saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Simpan</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

const KasbonCard = ({ k, toko, onPay }) => {
  const lunas = k.sisaHutang <= 0;
  const overdue = !lunas && k.jatuhTempo && daysUntil(k.jatuhTempo) < 0;
  return (
    <li data-testid={`kasbon-row-${k.idKasbon}`} className={`fade-up min-w-0 rounded-2xl border bg-white p-4 ${overdue ? "border-red-300 ring-1 ring-red-200" : ""}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-extrabold">{k.namaPelanggan}</p>
          <div className="mt-0.5"><DueBadge k={k} /></div>
          <p className="mt-1 text-xs text-slate-500">{tanggalID(k.tanggal)} {k.noHp && `· ${k.noHp}`}</p>
          <p className="mt-1 text-xs text-slate-500">Total {rupiah(k.totalHutang)} · Dibayar {rupiah(k.dibayar)}</p>
        </div>
        <div className="text-right">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Sisa</p>
          <p data-testid={`kasbon-remaining-${k.idKasbon}`} className={`font-mono text-lg font-extrabold ${lunas ? "text-emerald-600" : "text-orange-600"}`}>{lunas ? "LUNAS" : rupiah(k.sisaHutang)}</p>
        </div>
      </div>
      {!lunas && (
        <div className="mt-3 grid gap-2 sm:grid-cols-2 md:grid-cols-1 xl:grid-cols-2">
          <Button data-testid={`kasbon-pay-button-${k.idKasbon}`} variant="outline" className="h-11 font-bold" onClick={() => onPay(k)}><HandCoins className="mr-1.5 h-4 w-4" /> Catat Cicilan / Pelunasan</Button>
          <Button data-testid={`kasbon-wa-button-${k.idKasbon}`} className="h-11 bg-[#25D366] font-bold text-white hover:bg-[#1fb857]" onClick={() => window.open(waLink(k.noHp, reminder(k, toko)), "_blank")}><MessageCircle className="mr-1.5 h-4 w-4" /> Tagih via WhatsApp</Button>
        </div>
      )}
    </li>
  );
};

export default function KasbonTab() {
  const { kasbon, settings } = useData();
  const [showLunas, setShowLunas] = useState(false);
  const [pay, setPay] = useState(null);
  const open = kasbon.filter((k) => k.sisaHutang > 0);
  const totalPiutang = open.reduce((a, k) => a + k.sisaHutang, 0);
  const late = open.filter((k) => k.jatuhTempo && daysUntil(k.jatuhTempo) < 0);
  const list = (showLunas ? kasbon : open).slice().sort(dueSort);

  return (
    <div className="space-y-4">
      <div className="rounded-3xl bg-slate-900 p-5 text-white">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-orange-300">Total Piutang Belum Lunas</p>
        <p data-testid="kasbon-total-receivable" className="mt-1 font-mono text-4xl font-extrabold tracking-tight">{rupiah(totalPiutang)}</p>
        <p className="mt-1 text-sm text-slate-300">{open.length} kasbon belum lunas</p>
        {late.length > 0 && (
          <p data-testid="kasbon-overdue-summary" className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-red-600 px-3 py-1 text-xs font-bold">
            <AlertTriangle className="h-3.5 w-3.5" /> {late.length} lewat jatuh tempo · {rupiah(late.reduce((a, k) => a + k.sisaHutang, 0))}
          </p>
        )}
      </div>
      <label className="flex items-center gap-2 text-sm font-semibold text-slate-600">
        <Switch data-testid="kasbon-show-paid-switch" checked={showLunas} onCheckedChange={setShowLunas} /> Tampilkan yang sudah lunas
      </label>
      <ul data-testid="kasbon-list" className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {list.map((k) => <KasbonCard key={k.idKasbon} k={k} toko={settings.namaToko} onPay={setPay} />)}
      </ul>
      {!list.length && <p data-testid="kasbon-empty-state" className="py-12 text-center text-sm text-slate-500">Tidak ada kasbon yang belum lunas.</p>}
      {pay && <PayDialog k={pay} onClose={() => setPay(null)} />}
    </div>
  );
}
