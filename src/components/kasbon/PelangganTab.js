import { useMemo, useState } from "react";
import { MessageCircle, Search, UserRound, ChevronRight } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "../ui/dialog";
import { Input } from "../ui/input";
import { Button } from "../ui/button";
import { useData } from "../../context/DataContext";
import { custKey, phoneKey, rupiah, slug, tanggalID, waLink } from "../../lib/format";
import ReceiptModal from "../ReceiptModal";

const useCustomers = () => {
  const { penjualan, kasbon } = useData();
  return useMemo(() => {
    const recs = [
      ...penjualan.filter((s) => custKey(s.namaPelanggan) || phoneKey(s.noHp)).map((s) => ({ type: "sale", r: s })),
      ...kasbon.filter((k) => custKey(k.namaPelanggan) || phoneKey(k.noHp)).map((k) => ({ type: "kasbon", r: k })),
    ].sort((a, b) => new Date(a.r.tanggal) - new Date(b.r.tanggal));
    const nameToPhone = {};
    recs.forEach(({ r }) => { const p = phoneKey(r.noHp); if (p && custKey(r.namaPelanggan)) nameToPhone[custKey(r.namaPelanggan)] = p; });
    const m = {};
    recs.forEach(({ type, r }) => {
      const p = phoneKey(r.noHp) || nameToPhone[custKey(r.namaPelanggan)];
      const key = p ? `hp:${p}` : `nama:${custKey(r.namaPelanggan)}`;
      const c = (m[key] = m[key] || { key, nama: "", noHp: "", names: new Set(), sales: [], kasbon: [], last: 0 });
      if (r.namaPelanggan) { c.nama = String(r.namaPelanggan).trim(); c.names.add(c.nama); }
      if (r.noHp) c.noHp = r.noHp;
      c.last = Math.max(c.last, new Date(r.tanggal).getTime() || 0);
      (type === "sale" ? c.sales : c.kasbon).push(r);
    });
    return Object.values(m).map((c) => ({
      ...c,
      nama: c.nama || c.noHp,
      alias: [...c.names].filter((n) => n !== c.nama),
      totalBelanja: c.sales.reduce((a, s) => a + s.total, 0),
      sisa: c.kasbon.reduce((a, k) => a + k.sisaHutang, 0),
    })).sort((a, b) => b.last - a.last);
  }, [penjualan, kasbon]);
};

const Detail = ({ c, onClose, toko }) => {
  const [sale, setSale] = useState(null);
  const sales = c.sales.slice().sort((a, b) => new Date(b.tanggal) - new Date(a.tanggal));
  const msg = c.sisa > 0
    ? `Halo ${c.nama}, kami dari *${toko}* mengingatkan sisa kasbon sebesar *${rupiah(c.sisa)}*. Terima kasih atas kepercayaannya.`
    : `Halo ${c.nama}, terima kasih sudah berbelanja di *${toko}*.`;
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent data-testid="customer-detail-dialog" className="max-h-[94vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-extrabold">{c.nama}</DialogTitle>
          <DialogDescription>{c.noHp || "Tanpa nomor HP"} · {c.sales.length} transaksi{c.alias.length > 0 && ` · juga tercatat sebagai: ${c.alias.join(", ")}`}</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-2xl bg-emerald-50 p-3"><p className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">Total Belanja</p><p data-testid="customer-detail-total" className="font-mono text-lg font-extrabold text-emerald-800">{rupiah(c.totalBelanja)}</p></div>
          <div className="rounded-2xl bg-orange-50 p-3"><p className="text-[10px] font-bold uppercase tracking-wider text-orange-800">Sisa Kasbon</p><p data-testid="customer-detail-debt" className="font-mono text-lg font-extrabold text-orange-700">{rupiah(c.sisa)}</p></div>
        </div>
        {c.kasbon.length > 0 && (
          <div>
            <h3 className="mb-1 text-sm font-extrabold">Kasbon</h3>
            <ul className="divide-y rounded-xl border text-sm">
              {c.kasbon.map((k) => (
                <li key={k.idKasbon} data-testid={`customer-kasbon-${k.idKasbon}`} className="flex justify-between gap-2 px-3 py-2">
                  <span className="text-slate-600">{tanggalID(k.tanggal)} · {rupiah(k.totalHutang)}</span>
                  <span className={`font-mono font-bold ${k.sisaHutang > 0 ? "text-orange-600" : "text-emerald-600"}`}>{k.sisaHutang > 0 ? rupiah(k.sisaHutang) : "LUNAS"}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div>
          <h3 className="mb-1 text-sm font-extrabold">Riwayat Belanja</h3>
          <ul className="divide-y rounded-xl border text-sm">
            {sales.map((s) => (
              <li key={s.idTransaksi} className="min-w-0">
                <button data-testid={`customer-sale-${s.idTransaksi}`} onClick={() => setSale(s)} className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-slate-50">
                  <span className="min-w-0 flex-1 truncate">{tanggalID(s.tanggal)} · {s.items.map((i) => i.namaProduk).join(", ")}</span>
                  <span className="text-[10px] font-bold uppercase text-slate-500">{s.metodeBayar}</span>
                  <span className="font-mono font-bold">{rupiah(s.total)}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
        {c.noHp && (
          <Button data-testid="customer-wa-button" className="h-11 bg-[#25D366] font-bold text-white hover:bg-[#1fb857]" onClick={() => window.open(waLink(c.noHp, msg), "_blank")}>
            <MessageCircle className="mr-2 h-4 w-4" /> {c.sisa > 0 ? "Tagih via WhatsApp" : "Hubungi via WhatsApp"}
          </Button>
        )}
        <ReceiptModal sale={sale} open={!!sale} onOpenChange={(o) => !o && setSale(null)} />
      </DialogContent>
    </Dialog>
  );
};

export default function PelangganTab() {
  const { settings } = useData();
  const customers = useCustomers();
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(null);
  const list = customers.filter((c) => !q || [c.nama, ...c.alias].some((n) => custKey(n).includes(q.toLowerCase())) || (phoneKey(q) && phoneKey(c.noHp).includes(phoneKey(q))) || c.noHp.includes(q));
  const current = sel && customers.find((c) => c.key === sel);

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <Input data-testid="customer-search-input" value={q} onChange={(e) => setQ(e.target.value)} className="h-12 rounded-xl bg-white pl-9" placeholder="Cari pelanggan / bengkel / no HP" />
      </div>
      <ul data-testid="customer-list" className="grid gap-2 md:grid-cols-2">
        {list.map((c) => (
          <li key={c.key}>
            <button data-testid={`customer-row-${slug(c.nama)}`} onClick={() => setSel(c.key)} className="fade-up flex w-full items-center gap-3 rounded-2xl border bg-white p-4 text-left transition-colors hover:border-emerald-400">
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-slate-100"><UserRound className="h-5 w-5 text-slate-500" /></div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-extrabold">{c.nama}</p>
                <p className="truncate text-xs text-slate-500">{c.noHp && <span className="font-mono">{c.noHp} · </span>}{c.sales.length} transaksi · belanja {rupiah(c.totalBelanja)}</p>
              </div>
              {c.sisa > 0 && <span className="rounded-full bg-orange-100 px-2 py-0.5 font-mono text-xs font-bold text-orange-700">{rupiah(c.sisa)}</span>}
              <ChevronRight className="h-4 w-4 text-slate-300" />
            </button>
          </li>
        ))}
      </ul>
      {!list.length && <p data-testid="customer-empty-state" className="py-12 text-center text-sm text-slate-500">Belum ada data pelanggan. Isi nama pelanggan/bengkel saat transaksi.</p>}
      {current && <Detail c={current} toko={settings.namaToko} onClose={() => setSel(null)} />}
    </div>
  );
}
