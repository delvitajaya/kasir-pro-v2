const SETTINGS_KEY = 'kasir_pro_store_settings_v2';

export const BUSINESS_TYPES = [
  { id: 'retail', label: 'Toko Retail / Kelontong / Minimarket', hasVehicle: false },
  { id: 'bengkel', label: 'Bengkel & Toko Sparepart', hasVehicle: true },
  { id: 'fnb', label: 'Kafe / Warung Makan / Minuman', hasVehicle: false },
  { id: 'general', label: 'Usaha Umum / Grosir', hasVehicle: false },
];

export const DEFAULT_SETTINGS = {
  storeName: 'Toko Sejahtera',
  storeTagline: 'Melayani Sepenuh Hati',
  storeAddress: 'Jl. Raya Utama No. 1',
  storePhone: '0812-0000-0000',
  storeLogo: '',
  businessType: 'retail', // 'retail' | 'bengkel' | 'fnb' | 'general'
  receiptFooter: 'Terima kasih atas kunjungan Anda!\nBarang yang sudah dibeli tidak dapat ditukar.',
  taxRate: 0,
  enableSound: true,
  printerWidth: '58mm',
};

export function getSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) {
      // Migrasi dari pengaturan lama jika ada
      const legacy = localStorage.getItem('storeSettings') || localStorage.getItem('kasir_settings');
      if (legacy) {
        return { ...DEFAULT_SETTINGS, ...JSON.parse(legacy) };
      }
      return DEFAULT_SETTINGS;
    }
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch (e) {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(newSettings) {
  try {
    const merged = { ...getSettings(), ...newSettings };
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(merged));
    window.dispatchEvent(new Event('store-settings-updated'));
    return merged;
  } catch (e) {
    console.error('Gagal menyimpan pengaturan:', e);
    return newSettings;
  }
}

export function isVehicleFeatureEnabled() {
  const settings = getSettings();
  return settings.businessType === 'bengkel';
}
