import { useEffect, useState } from "react";
import { Lock } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
import KasbonTab from "../components/kasbon/KasbonTab";
import LaporanTab from "../components/kasbon/LaporanTab";
import PelangganTab from "../components/kasbon/PelangganTab";
import ClosingTab from "../components/kasbon/ClosingTab";
import { isCashierMode } from "../lib/ownerLock";

export default function KasbonLaporanPage() {
  const [locked, setLocked] = useState(() => isCashierMode());

  useEffect(() => {
    const sync = () => setLocked(isCashierMode());
    window.addEventListener("kasir_owner_lock_changed", sync);
    return () => window.removeEventListener("kasir_owner_lock_changed", sync);
  }, []);

  return (
    <div className="mx-auto max-w-5xl px-4 py-4 lg:px-8 lg:py-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-700">Buku Kasbon &amp; Laporan</p>
          <h1 className="text-3xl font-extrabold tracking-tight lg:text-4xl">
            {locked ? "Kasbon & Tutup Shift Kasir." : "Catatan keuangan toko."}
          </h1>
        </div>
        {locked && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-extrabold text-amber-900">
            <Lock className="h-3.5 w-3.5" /> Mode Kasir Aktif (Laporan Laba Dikunci)
          </span>
        )}
      </div>

      <Tabs defaultValue="kasbon" className="mt-4">
        <TabsList className={`grid h-12 w-full rounded-xl md:w-[600px] ${locked ? "grid-cols-3" : "grid-cols-4"}`}>
          <TabsTrigger data-testid="tab-kasbon" value="kasbon" className="h-10 rounded-lg px-1 text-xs font-bold sm:text-sm">Kasbon</TabsTrigger>
          <TabsTrigger data-testid="tab-pelanggan" value="pelanggan" className="h-10 rounded-lg px-1 text-xs font-bold sm:text-sm">Pelanggan</TabsTrigger>
          {!locked && (
            <TabsTrigger data-testid="tab-laporan" value="laporan" className="h-10 rounded-lg px-1 text-xs font-bold sm:text-sm">Laporan</TabsTrigger>
          )}
          <TabsTrigger data-testid="tab-tutup-kasir" value="tutup" className="h-10 rounded-lg px-1 text-xs font-bold sm:text-sm">Tutup Kasir</TabsTrigger>
        </TabsList>
        <TabsContent value="kasbon" className="mt-4"><KasbonTab /></TabsContent>
        <TabsContent value="pelanggan" className="mt-4"><PelangganTab /></TabsContent>
        {!locked && <TabsContent value="laporan" className="mt-4"><LaporanTab /></TabsContent>}
        <TabsContent value="tutup" className="mt-4"><ClosingTab /></TabsContent>
      </Tabs>
    </div>
  );
}
