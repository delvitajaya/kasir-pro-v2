import { Users, Tag } from "lucide-react";
import { useData } from "../../context/DataContext";
import { getSecondPriceLabel } from "../../lib/categories";

export default function PriceModeToggle({ mode, setMode }) {
  const { settings } = useData();
  const secondLabel = getSecondPriceLabel(settings?.jenisUsaha);

  return (
    <div className="mt-3 grid grid-cols-2 rounded-xl border border-slate-200 bg-slate-100/90 p-1 text-xs font-bold">
      <button
        type="button"
        data-testid="price-mode-umum"
        onClick={() => setMode("Umum")}
        className={`flex items-center justify-center gap-1.5 rounded-lg py-2 transition-all ${
          mode === "Umum"
            ? "bg-white text-blue-700 shadow-xs"
            : "text-slate-600 hover:text-slate-900"
        }`}
      >
        <Users className="h-3.5 w-3.5" /> Harga Umum
      </button>
      <button
        type="button"
        data-testid="price-mode-bengkel"
        onClick={() => setMode("Bengkel")}
        className={`flex items-center justify-center gap-1.5 rounded-lg py-2 transition-all ${
          mode === "Bengkel"
            ? "bg-amber-500 text-white shadow-xs"
            : "text-slate-600 hover:text-slate-900"
        }`}
      >
        <Tag className="h-3.5 w-3.5" /> {secondLabel}
      </button>
    </div>
  );
}
