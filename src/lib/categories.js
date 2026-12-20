import { KATEGORI } from "./format";

const CAT_STORAGE_KEY = "kasir_rvsn_custom_categories";

export const BUSINESS_PRESETS = {
  otomotif: {
    label: "Bengkel & Sparepart Otomotif",
    categories: [...KATEGORI],
  },
  sembako: {
    label: "Toko Sembako / Minimarket",
    categories: [
      "Beras & Bahan Pokok",
      "Minyak, Gula & Bumbu",
      "Minuman & Kemasan",
      "Snack & Makanan Ringan",
      "Sabun & Kebersihan",
      "Rokok & Tembakau",
      "Obat & Kebutuhan Harian",
      "Lainnya",
    ],
  },
  kuliner: {
    label: "Warung Makan / Cafe / Minuman",
    categories: [
      "Makanan Berat",
      "Minuman Dingin",
      "Kopi & Minuman Panas",
      "Cemilan & Gorengan",
      "Paket Hemat",
      "Topping & Tambahan",
      "Lainnya",
    ],
  },
  fashion: {
    label: "Toko Pakaian / Hijab / Kosmetik",
    categories: [
      "Atasan & Baju",
      "Bawahan & Celana",
      "Hijab & Kerudung",
      "Skincare & Kosmetik",
      "Tas, Sepatu & Sandal",
      "Aksesoris",
      "Lainnya",
    ],
  },
  umum: {
    label: "Toko Retail / Usaha Umum",
    categories: [
      "Produk Utama",
      "Produk Pendukung",
      "Jasa & Layanan",
      "Paket / Bundling",
      "Lainnya",
    ],
  },
};

export function applyBusinessPreset(jenisUsaha) {
  const preset = BUSINESS_PRESETS[jenisUsaha] || BUSINESS_PRESETS.umum;
  return saveCategories(preset.categories);
}

export function loadCategories(produkList = []) {
  let saved = null;
  try {
    const raw = JSON.parse(localStorage.getItem(CAT_STORAGE_KEY) || "null");
    if (Array.isArray(raw) && raw.length > 0) saved = raw;
  } catch {}

  const base = saved || [...KATEGORI];
  const fromProducts = (produkList || [])
    .map((p) => String(p.kategori || "").trim())
    .filter((k) => k && k !== "Semua" && k !== "Lainnya");

  const merged = Array.from(new Set([...base, ...fromProducts]));
  if (!merged.includes("Lainnya")) merged.push("Lainnya");
  return merged;
}

export function saveCategories(list) {
  const cleaned = Array.from(
    new Set(
      (list || [])
        .map((c) => String(c || "").trim())
        .filter((c) => c && c.toLowerCase() !== "semua")
    )
  );
  if (!cleaned.includes("Lainnya")) cleaned.push("Lainnya");
  localStorage.setItem(CAT_STORAGE_KEY, JSON.stringify(cleaned));
  window.dispatchEvent(new Event("kasir_categories_updated"));
  return cleaned;
}

export function resetDefaultCategories() {
  localStorage.removeItem(CAT_STORAGE_KEY);
  window.dispatchEvent(new Event("kasir_categories_updated"));
  return [...KATEGORI];
}

export function getSecondPriceLabel(jenisUsaha) {
  const map = {
    otomotif: "Harga Bengkel",
    sembako: "Harga Grosir",
    kuliner: "Member / Online",
    fashion: "Harga Reseller",
    umum: "Harga Grosir",
  };
  return map[jenisUsaha] || "Harga Grosir";
}

export function getPriceLabels(input) {
  const jenisUsaha =
    typeof input === "string"
      ? input
      : input?.jenisUsaha || input?.businessType || "otomotif";

  const second = getSecondPriceLabel(jenisUsaha);
  const firstMap = {
    otomotif: "Harga Umum",
    sembako: "Harga Eceran",
    kuliner: "Harga Normal",
    fashion: "Harga Ecer",
    umum: "Harga Umum",
  };
  const first =
    (typeof input === "object" && input?.labelHargaUmum) ||
    firstMap[jenisUsaha] ||
    "Harga Umum";
  const secondFinal =
    (typeof input === "object" && input?.labelHargaGrosir) || second;

  return {
    umum: first,
    grosir: secondFinal,
    primary: first,
    secondary: secondFinal,
    first,
    second: secondFinal,
  };
}
