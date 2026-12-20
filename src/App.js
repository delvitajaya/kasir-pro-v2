import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "sonner";
import { DataProvider } from "./context/DataContext";
import Layout from "./components/Layout";
import LicenseGate from "./components/LicenseGate";
import POSPage from "./pages/POSPage";
import ProdukPage from "./pages/ProdukPage";
import KasbonLaporanPage from "./pages/KasbonLaporanPage";
import OwnerFinancePage from "./pages/OwnerFinancePage";

export default function App() {
  return (
    <BrowserRouter>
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
    </BrowserRouter>
  );
}
