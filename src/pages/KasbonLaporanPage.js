import { useEffect, useState } from "react";
import { Lock } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
import KasbonTab from "../components/kasbon/KasbonTab";
import LaporanTab from "../components/kasbon/LaporanTab";
import PelangganTab from "../components/kasbon/PelangganTab";
import RiwayatTab from "../components/kasbon/RiwayatTab";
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
    <div className="mx-auto max-w-5xl px-4 py-4 lg:px-7 lg:py-6">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-blue-600">
            Piutang &amp; Rekap Harian
          </p>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            {locked ? "Kasbon & Rekap Setor Harian" : "Buku Kasbon & Laporan Toko"}
          </h1>
        </div>
        {locked && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-extrabold text-amber-800">
            <Lock className="h-3.5 w-3.5 text-amber-600" /> Mode Kasir (Laporan Laba Dikunci)
          </span>
        )}
      </div>

      <Tabs defaultValue="kasbon" className="mt-4">
        <TabsList
          className="flex h-12 w-full justify-start overflow-x-auto rounded-xl border border-slate-200 bg-slate-100 p-1 md:w-[680px]"
        >
          <TabsTrigger data-testid="tab-kasbon" value="kasbon" className="h-10 flex-1 shrink-0 rounded-lg px-1.5 text-xs font-bold data-[state=active]:bg-white data-[state=active]:text-blue-700 data-[state=active]:shadow-2xs sm:text-sm">
            Kasbon
          </TabsTrigger>
          <TabsTrigger value="riwayat" className="h-10 flex-1 shrink-0 rounded-lg px-1.5 text-xs font-bold data-[state=active]:bg-white data-[state=active]:text-blue-700 sm:text-sm">
            Riwayat
          </TabsTrigger>
          <TabsTrigger data-testid="tab-pelanggan" value="pelanggan" className="h-10 flex-1 shrink-0 rounded-lg px-1.5 text-xs font-bold data-[state=active]:bg-white data-[state=active]:text-blue-700 data-[state=active]:shadow-2xs sm:text-sm">
            Pelanggan
          </TabsTrigger>
          {!locked && (
            <TabsTrigger data-testid="tab-laporan" value="laporan" className="h-10 flex-1 shrink-0 rounded-lg px-1.5 text-xs font-bold data-[state=active]:bg-white data-[state=active]:text-blue-700 data-[state=active]:shadow-2xs sm:text-sm">
              Laporan
            </TabsTrigger>
          )}
          <TabsTrigger data-testid="tab-tutup-kasir" value="tutup" className="h-10 flex-1 shrink-0 rounded-lg px-1.5 text-xs font-bold data-[state=active]:bg-white data-[state=active]:text-blue-700 data-[state=active]:shadow-2xs sm:text-sm">
            <span className="sm:hidden">Rekap</span><span className="hidden sm:inline">Rekap Harian</span>
          </TabsTrigger>
        </TabsList>
        <TabsContent value="kasbon" className="mt-4"><KasbonTab /></TabsContent>
        <TabsContent value="riwayat" className="mt-4"><RiwayatTab /></TabsContent>
        <TabsContent value="pelanggan" className="mt-4"><PelangganTab /></TabsContent>
        {!locked && <TabsContent value="laporan" className="mt-4"><LaporanTab /></TabsContent>}
        <TabsContent value="tutup" className="mt-4"><ClosingTab /></TabsContent>
      </Tabs>
    </div>
  );
}
