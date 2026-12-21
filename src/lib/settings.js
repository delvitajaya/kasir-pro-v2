import { CENTRAL_SERVER_URL } from "./license";

const KEY = "kasir_settings";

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
