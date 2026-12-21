import { useRef } from "react";
import { Download, Upload, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { useData } from "../context/DataContext";
import { getSavedLicense } from "../lib/license";

export default function LocalBackupSection() {
  const { produk, penjualan, kasbon, pembelian, keuangan, pengaturan, settings, refresh } = useData();
  const fileRef = useRef(null);

  const storeKey = String(settings?.username || getSavedLicense()?.username || "default").trim().toLowerCase() || "default";

  const handleExport = () => {
    const payload = {
      app: "KasirKu Pro",
      exportedAt: new Date().toISOString(),
      username: storeKey,
      data: { produk, penjualan, kasbon, pembelian, keuangan, pengaturan },
      outbox: JSON.parse(localStorage.getItem(`kasirku_offline_outbox_${storeKey}`) || "[]"),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Backup_KasirKu_${storeKey}_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("File cadangan (.json) berhasil diunduh ke folder Downloads!");
  };

  const handleImport = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(String(ev.target?.result || "{}"));
        if (!parsed?.data || !Array.isArray(parsed.data.produk)) {
          return toast.error("Format file backup tidak valid!");
        }
        if (!window.confirm("Pulihkan data dari file ini? Data lokal saat ini akan diganti dengan isi file backup.")) {
          return;
        }
        localStorage.setItem(`kasirku_offline_cache_${storeKey}`, JSON.stringify(parsed.data));
        if (Array.isArray(parsed.outbox)) {
          localStorage.setItem(`kasirku_offline_outbox_${storeKey}`, JSON.stringify(parsed.outbox));
        }
        toast.success("Data lokal berhasil dipulihkan!");
        refresh(settings);
      } catch {
        toast.error("Gagal membaca file backup JSON.");
      } finally {
        e.target.value = "";
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-2.5 rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
      <div className="flex items-start gap-2">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
        <div>
          <p className="text-xs font-extrabold text-slate-900">Cadangan Data Lokal (Sabuk Pengaman)</p>
          <p className="text-[11px] text-slate-500">
            Simpan file cadangan ke memori HP/PC sebelum membersihkan cache browser.
          </p>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={handleExport} className="btn-press flex h-10 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 text-xs font-extrabold text-white hover:bg-slate-800">
          <Download className="h-3.5 w-3.5 text-emerald-400" /> Unduh Backup
        </button>
        <button type="button" onClick={() => fileRef.current?.click()} className="btn-press flex h-10 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-extrabold text-slate-700 hover:bg-slate-100">
          <Upload className="h-3.5 w-3.5 text-blue-600" /> Pulihkan File
        </button>
        <input ref={fileRef} type="file" accept=".json,application/json" onChange={handleImport} className="hidden" />
      </div>
    </div>
  );
}
