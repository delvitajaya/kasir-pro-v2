export const DEFAULT_API_URL =
  "https://googleusercontent.com";

const KEY = "kasir_settings";

export const DEFAULT_SETTINGS = {
  namaToko: "Nama Toko Anda",
  alamatToko: "Alamat Toko & No. WhatsApp",
  pesanPenutup: "Terima kasih atas kunjungan Anda!",
  jenisUsaha: "retail", // Pilihan: "retail" (Umum/Kelontong) atau "bengkel" (Sparepart/Otomotif)
  apiUrl: DEFAULT_API_URL,
  demo: false,
};

export const loadSettings = () => {
  try {
    return { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem(KEY) || "{}") };
  } catch {
    return DEFAULT_SETTINGS;
  }
};

export const saveSettings = (s) => localStorage.setItem(KEY, JSON.stringify(s));
