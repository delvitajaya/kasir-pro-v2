import { Car } from "lucide-react";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { TIPE_MOBIL, slug, tipeList } from "../lib/format";

export default function VehicleInput({ value, onChange }) {
  const list = tipeList(value);
  const has = (t) => list.some((x) => x.toLowerCase() === t.toLowerCase());
  const toggle = (t) => onChange((has(t) ? list.filter((x) => x.toLowerCase() !== t.toLowerCase()) : [...list, t]).join(", "));

  return (
    <div className="space-y-1.5">
      <Label htmlFor="pf-tipe" className="text-xs font-bold uppercase tracking-wider text-slate-500">Cocok untuk Tipe / Merk Mobil</Label>
      <div className="relative">
        <Car className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <Input id="pf-tipe" data-testid="product-vehicle-input" className="h-11 pl-9" placeholder="mis. Avanza, Xenia (pisahkan dengan koma)" value={value} onChange={(e) => onChange(e.target.value)} />
      </div>
      <div className="flex flex-wrap gap-1.5">
        {TIPE_MOBIL.map((t) => (
          <button key={t} type="button" data-testid={`vehicle-chip-${slug(t)}`} onClick={() => toggle(t)}
            className={`rounded-full border px-2.5 py-1 text-[11px] font-bold transition-colors ${has(t) ? "border-blue-600 bg-blue-600 text-white" : "bg-white text-slate-600 hover:border-blue-400"}`}>{t}</button>
        ))}
      </div>
    </div>
  );
}
