import { useEffect } from "react";
import { BrowserRouter, HashRouter, Routes, Route, Navigate } from "react-router-dom";
import { Toaster, toast } from "sonner";
import { DataProvider } from "./context/DataContext";
import Layout from "./components/Layout";
import LicenseGate from "./components/LicenseGate";
import POSPage from "./pages/POSPage";
import ProdukPage from "./pages/ProdukPage";
import KasbonLaporanPage from "./pages/KasbonLaporanPage";
import OwnerFinancePage from "./pages/OwnerFinancePage";
import { checkForAppUpdate, applyAppUpdate } from "./lib/appVersion";

export default function App() {
  useEffect(() => {
    let timer;
    const runAutoCheck = async () => {
      const res = await checkForAppUpdate();
      if (res.status === "available") {
        toast.info(
          `Pembaruan KasirKu Pro v${res.latestVersion} tersedia! Memperbarui otomatis...`,
          { duration: 3000 }
        );
        timer = setTimeout(() => {
          applyAppUpdate(res.latestVersion);
        }, 2000);
      }
    };

    runAutoCheck();
    window.addEventListener("online", runAutoCheck);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("online", runAutoCheck);
    };
  }, []);

  const Router =
    typeof window !== "undefined" && window.location.protocol === "file:"
      ? HashRouter
      : BrowserRouter;

  return (
    <Router>
      <Toaster
        richColors
        position="top-center"
        toastOptions={{
          style: {
            borderRadius: "14px",
            fontFamily: "'Plus Jakarta Sans', sans-serif",
            fontSize: "13px",
            fontWeight: 600,
          },
        }}
      />
      <LicenseGate>
        <DataProvider>
          <Layout>
            <Routes>
              <Route path="/" element={<POSPage />} />
              <Route path="/produk" element={<ProdukPage />} />
              <Route path="/kasbon" element={<KasbonLaporanPage />} />
              <Route path="/keuangan" element={<OwnerFinancePage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Layout>
        </DataProvider>
      </LicenseGate>
    </Router>
  );
}
