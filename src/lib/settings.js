import { CENTRAL_SERVER_URL } from "./license";

const KEY = "kasir_settings";

export const JENIS_USAHA_OPTIONS = [
  { value: "otomotif", label: "Bengkel & Sparepart Otomotif" },
  { value: "retail", label: "Toko Kelontong / Minimarket / Grosir" },
  { value: "fnb", label: "Warung Makan / Cafe / Minuman" },
  { value: "fashion", label: "Toko Pakaian / Aksesoris" },
  { value: "elektronik", label: "Konter HP / Aksesoris / Elektronik" },
  { value: "umum", label: "Usaha Retail Umum Lainnya" },
];

export const DEFAULT_SETTINGS = {
  namaToko: "Nama Toko Anda",
  alamatToko: "Alamat Toko & No. WhatsApp",
  pesanPenutup: "Terima kasih atas kunjungan Anda!",
  jenisUsaha: "otomotif",
  apiUrl: CENTRAL_SERVER_URL,
};

export const loadSettings = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || "{}");
    delete saved.demo;
    return {
      ...DEFAULT_SETTINGS,
      ...saved,
      apiUrl: CENTRAL_SERVER_URL,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
};

export const saveSettings = (s) => {
  const clean = { ...s };
  delete clean.demo;
  localStorage.setItem(KEY, JSON.stringify(clean));
};
