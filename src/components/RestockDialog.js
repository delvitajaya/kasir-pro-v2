import { useEffect, useState } from "react";
import { toast } from "sonner";
import { MessageCircle } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "./ui/dialog";
import { Input } from "./ui/input";
import { Button } from "./ui/button";
import { Checkbox } from "./ui/checkbox";
import { useData } from "../context/DataContext";
import { waLink, waNumber } from "../lib/format";

const buildMsg = (rows, toko, supplier) =>
  `Halo ${supplier || "Bapak/Ibu"}, kami dari *${toko}* ingin order restock sparepart berikut:\n\n` +
  rows.map((r, i) => `${i + 1}. ${r.namaProduk}${r.nomorPart ? ` (Part: ${r.nomorPart})` : ""}${r.tipeMobil ? ` - ${r.tipeMobil}` : ""}\n   Sisa stok: ${r.stok} | Order: *${r.order} pcs*`).join("\n") +
  `\n\nMohon info ketersediaan & harganya. Terima kasih.`;

export default function RestockDialog({ open, onOpenChange, items }) {
  const { settings, setSettings } = useData();
  const [rows, setRows] = useState([]);
  const [sup, setSup] = useState({ nama: "", hp: "" });

  useEffect(() => {
    if (!open) return;
    setRows(items.map((p) => ({ ...p, pilih: true, order: Math.max(1, 10 - p.stok) })));
    setSup({ nama: settings.namaSupplier || "", hp: settings.noSupplier || "" });
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const upd = (barcode, patch) => setRows((rs) => rs.map((r) => (r.barcode === barcode ? { ...r, ...patch } : r)));
  const chosen = rows.filter((r) => r.pilih && r.order > 0);

  const send = () => {
    if (!chosen.length) return toast.error("Pilih minimal 1 sparepart");
    if (!waNumber(sup.hp)) return toast.error("Isi nomor WhatsApp supplier/sales");
    setSettings({ ...settings, namaSupplier: sup.nama, noSupplier: sup.hp });
    window.open(waLink(sup.hp, buildMsg(chosen, settings.namaToko, sup.nama)), "_blank");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-testid="restock-dialog" className="max-h-[94vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-extrabold">Pengingat Restock</DialogTitle>
          <DialogDescription>Sparepart stok ≤ 5. Atur jumlah order lalu kirim ke supplier/sales via WhatsApp.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-2">
          <Input data-testid="restock-supplier-name-input" className="h-11" placeholder="Nama supplier/sales" value={sup.nama} onChange={(e) => setSup({ ...sup, nama: e.target.value })} />
          <Input data-testid="restock-supplier-phone-input" inputMode="tel" className="h-11" placeholder="No WA supplier" value={sup.hp} onChange={(e) => setSup({ ...sup, hp: e.target.value })} />
        </div>
        <ul className="divide-y rounded-xl border">
          {rows.map((r) => (
            <li key={r.barcode} data-testid={`restock-row-${r.barcode}`} className="flex items-center gap-3 p-3">
              <Checkbox data-testid={`restock-check-${r.barcode}`} checked={r.pilih} onCheckedChange={(v) => upd(r.barcode, { pilih: !!v })} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold">{r.namaProduk}</p>
                <p className="truncate text-xs text-slate-500">{r.nomorPart && `#${r.nomorPart} · `}Sisa <b className={r.stok <= 0 ? "text-red-600" : "text-amber-700"}>{r.stok}</b></p>
              </div>
              <Input data-testid={`restock-qty-${r.barcode}`} type="number" min="1" className="h-10 w-20 font-mono" value={r.order} onChange={(e) => upd(r.barcode, { order: Number(e.target.value) || 0 })} />
            </li>
          ))}
        </ul>
        <Button data-testid="restock-send-whatsapp-button" className="h-12 bg-[#25D366] font-bold text-white hover:bg-[#1fb857]" onClick={send}>
          <MessageCircle className="mr-2 h-5 w-5" /> Kirim {chosen.length} Item ke WhatsApp Supplier
        </Button>
      </DialogContent>
    </Dialog>
  );
}
