import { localDate } from "@/lib/format";
import { loadSettings, saveSettings } from "./settings";
import { CENTRAL_SERVER_URL, getSavedLicense, getSessionToken, clearSavedLicense } from "./license";

const num = (v) => Number(v) || 0;
const pick = (o, keys, def) => {
  if (!o || typeof o !== "object") return def;
  for (const k of keys) {
    if (o[k] !== undefined && o[k] !== null && o[k] !== "") return o[k];
  }
  return def;
};

const toArr = (v) => {
  if (Array.isArray(v)) return v;
  if (typeof v === "string") {
    const trimmed = v.trim();
    if (!trimmed) return [];
    try {
      const parsed = JSON.parse(trimmed);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
};

export const normProduct = (p) => ({
  barcode: String(pick(p, ["barcode", "Barcode", "kode"], "")),
  namaProduk: String(pick(p, ["namaProduk", "nama", "name", "Nama"], "(tanpa nama)")),
  kategori: pick(p, ["kategori", "Kategori"], "Lainnya"),
  tipeMobil: String(pick(p, ["tipeMobil", "tipe", "merkMobil", "kendaraan"], "")),
  nomorPart: String(pick(p, ["nomorPart", "noPart", "partNumber", "oem", "kodeOEM"], "")),
  hargaBengkel: num(pick(p, ["hargaBengkel", "hargaGrosir"], 0)),
  hargaModal: num(pick(p, ["hargaModal", "modal"], 0)),
  hargaJual: num(pick(p, ["hargaJual", "harga", "price"], 0)),
  stok: num(pick(p, ["stok", "Stok", "stock"], 0)),
});

export const normSale = (s) => {
  const items = toArr(pick(s, ["items", "detail", "itemsJson"], [])).map((i) => ({
    ...i,
    namaProduk: pick(i, ["namaProduk", "nama"], "-"),
    qty: num(i?.qty),
    hargaJual: num(pick(i, ["hargaJual", "harga"], 0)),
    hargaModal: num(i?.hargaModal),
  }));
  const laba = items.reduce((a, i) => a + (i.hargaJual - i.hargaModal) * i.qty, 0);
  return {
    ...s,
    idTransaksi: String(pick(s, ["idTransaksi", "id"], "-")),
    tanggal: pick(s, ["tanggal", "waktu", "date", "timestamp"], ""),
    items,
    total: num(pick(s, ["total", "totalBelanja"], 0)),
    labaKotor: num(pick(s, ["labaKotor", "laba"], laba)),
    metodeBayar: pick(s, ["metodeBayar", "metode"], "-"),
    namaPelanggan: pick(s, ["namaPelanggan", "pelanggan"], ""),
    jenisHarga: pick(s, ["jenisHarga"], "Umum"),
  };
};

export const normKasbon = (k, i) => {
  const total = num(pick(k, ["totalHutang", "total", "totalBelanja"], 0));
  const dibayar = num(pick(k, ["dibayar", "totalBayar", "terbayar", "dp"], 0));
  const sisa = num(pick(k, ["sisaHutang", "sisa", "sisaKasbon"], total - dibayar));
  return {
    ...k,
    idKasbon: String(pick(k, ["idKasbon", "id", "idTransaksi"], `ROW-${i + 2}`)),
    namaPelanggan: pick(k, ["namaPelanggan", "nama", "pelanggan"], "-"),
    noHp: String(pick(k, ["noHp", "noWa", "hp", "noHP"], "")),
    tanggal: pick(k, ["tanggal", "waktu"], ""),
    totalHutang: total,
    dibayar,
    sisaHutang: sisa,
    riwayatBayar: toArr(k?.riwayatBayar),
    status: pick(k, ["status"], sisa <= 0 ? "Lunas" : "Belum Lunas"),
    jatuhTempo: String(pick(k, ["jatuhTempo", "tempo", "dueDate"], "")).slice(0, 10),
  };
};

export const normPurchase = (b) => {
  const items = toArr(b?.items).map((i) => ({
    ...i,
    qty: num(i?.qty),
    hargaBeli: num(i?.hargaBeli ?? i?.hargaModal),
  }));
  return {
    ...b,
    idPembelian: String(pick(b, ["idPembelian", "id"], "-")),
    tanggal: pick(b, ["tanggal"], ""),
    namaSupplier: pick(b, ["namaSupplier", "supplier"], "-"),
    noFaktur: String(pick(b, ["noFaktur", "faktur"], "")),
    items,
    total: num(
      pick(
        b,
        ["total"],
        items.reduce((a, i) => a + i.qty * i.hargaBeli, 0)
      )
    ),
  };
};

export const normFinance = (f) => ({
  id: String(pick(f, ["id"], "")),
  tanggal: localDate(pick(f, ["tanggal"], "")),
  jenis: String(pick(f, ["jenis"], "Expenses")),
  kategori: String(pick(f, ["kategori"], "Lainnya")),
  dompet: String(pick(f, ["dompet"], "Laci Tunai")),
  dompetTujuan: String(pick(f, ["dompetTujuan"], "")),
  nominal: num(pick(f, ["nominal"], 0)),
  catatan: String(pick(f, ["catatan"], "")),
  dibuatPada: String(pick(f, ["dibuatPada"], "")),
});

export const normalize = (d = {}) => ({
  produk: toArr(d?.produk).map(normProduct),
  penjualan: toArr(d?.penjualan).map(normSale),
  kasbon: toArr(d?.kasbon).map(normKasbon),
  pembelian: toArr(d?.pembelian).map(normPurchase),
  keuangan: toArr(d?.keuangan).map(normFinance),
  pengaturan: d?.pengaturan && typeof d.pengaturan === "object" ? d.pengaturan : {},
});

const getActiveUsername = (settings) => {
  const acc = getSavedLicense();
  return String(settings?.username || acc?.username || "")
    .trim()
    .toLowerCase();
};

const handleUnauthorized = (message) => {
  clearSavedLicense();
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("kasir_session_expired", { detail: message }));
  }
  throw new Error(message || "Sesi berakhir atau tidak valid. Silakan login ulang.");
};

export const fetchAll = async (settings) => {
  const username = getActiveUsername(settings);
  const token = getSessionToken();
  if (!username || !token) {
    return normalize({
      produk: [],
      penjualan: [],
      kasbon: [],
      pembelian: [],
      keuangan: [],
      pengaturan: {},
    });
  }
  const url = `${CENTRAL_SERVER_URL}?action=fetch&username=${encodeURIComponent(username)}&token=${encodeURIComponent(token)}&t=${Date.now()}`;
  const response = await fetch(url, { method: "GET", redirect: "follow" });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const data = await response.json();
  if (data.status === "unauthorized") {
    handleUnauthorized(data.message);
  }
  if (data.status && data.status !== "success") {
    throw new Error(data.message || "Gagal memuat data");
  }
  if (data.pengaturan && typeof data.pengaturan === "object" && Object.keys(data.pengaturan).length > 0) {
    saveSettings({ ...loadSettings(), ...data.pengaturan });
  }
  return normalize(data);
};

export const postAction = async (settings, action, data, extra = {}) => {
  const username = getActiveUsername(settings);
  const token = getSessionToken();
  if (!username || !token) throw new Error("Sesi akun toko tidak ditemukan. Silakan login ulang.");
  const payload = JSON.stringify({ username, token, action, data, ...extra });
  const response = await fetch(CENTRAL_SERVER_URL, {
    method: "POST",
    redirect: "follow",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: payload,
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const result = await response.json();
  if (result.status === "unauthorized") {
    handleUnauthorized(result.message);
  }
  return result;
};

export const postBatchSync = async (settings, items) => {
  const username = getActiveUsername(settings);
  const token = getSessionToken();
  if (!username || !token) throw new Error("Sesi akun toko tidak ditemukan. Silakan login ulang.");

  const payload = JSON.stringify({
    username,
    token,
    action: "batchSync",
    items: items.map((job) => ({
      queueId: job.id,
      action: job.action,
      data: job.payload,
      extra: job.extra || {},
    })),
  });

  const response = await fetch(CENTRAL_SERVER_URL, {
    method: "POST",
    redirect: "follow",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: payload,
  });

  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const result = await response.json();
  if (result.status === "unauthorized") {
    handleUnauthorized(result.message);
  }
  if (result.status && result.status !== "success") {
    throw new Error(result.message || "Gagal sinkronisasi batch");
  }
  return result;
};

export const errMsg = (e) => e?.response?.data?.detail || e?.message || "Terjadi kesalahan";
