import { Users, Tag } from "lucide-react";
import { useData } from "../../context/DataContext";
import { getSecondPriceLabel } from "../../lib/categories";

export default function PriceModeToggle({ mode, setMode }) {
  const { settings } = useData();
  const secondLabel = getSecondPriceLabel(settings?.jenisUsaha);

  return (
    <div className="mt-3 grid grid-cols-2 rounded-xl border bg-white p-1 text-xs font-bold">
      <button
        type="button"
        data-testid="price-mode-umum"
        onClick={() => setMode("Umum")}
        className={`flex items-center justify-center gap-1.5 rounded-lg py-2 transition-colors ${
          mode === "Umum" ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"
        }`}
      >
        <Users className="h-3.5 w-3.5" /> Harga Umum
      </button>
      <button
        type="button"
        data-testid="price-mode-bengkel"
        onClick={() => setMode("Bengkel")}
        className={`flex items-center justify-center gap-1.5 rounded-lg py-2 transition-colors ${
          mode === "Bengkel" ? "bg-orange-600 text-white" : "text-slate-600 hover:bg-orange-50"
        }`}
      >
        <Tag className="h-3.5 w-3.5" /> {secondLabel}
      </button>
    </div>
  );
}
