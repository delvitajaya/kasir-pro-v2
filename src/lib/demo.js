import { applyAction } from "./actions";
import { addDaysISO } from "./format";

const KEY = "kasir_demo_data_v5";

const P = (barcode, namaProduk, kategori, tipeMobil, hargaModal, hargaJual, stok) => ({ barcode, namaProduk, kategori, tipeMobil, hargaModal, hargaJual, stok });

const seed = () => {
  const now = Date.now();
  const H = 3600e3;
  const produk = [
    P("8991001000011", "Oli Shell Helix HX7 10W-40 4L", "Oli & Pelumas", "Universal", 290000, 345000, 14),
    P("8991001000028", "Oli Toyota TMO 10W-40 4L", "Oli & Pelumas", "Avanza, Innova, Rush", 310000, 365000, 4),
    P("8991001000035", "Oli Transmisi Matic ATF 1L", "Oli & Pelumas", "Universal", 75000, 95000, 18),
    P("8991001000042", "Filter Oli Avanza/Xenia", "Filter (Oli, Udara, Kabin, Solar)", "Avanza, Xenia, Rush, Terios", 28000, 40000, 25),
    P("8991001000059", "Filter Udara Innova Reborn", "Filter (Oli, Udara, Kabin, Solar)", "Innova", 85000, 115000, 3),
    P("8991001000066", "Filter Solar L300", "Filter (Oli, Udara, Kabin, Solar)", "L300", 45000, 65000, 9),
    P("8991001000073", "Filter Kabin AC Xpander", "Filter (Oli, Udara, Kabin, Solar)", "Xpander", 55000, 80000, 7),
    P("8991001000080", "Kampas Rem Depan Avanza", "Sistem Rem (Kampas, Piringan, Minyak Rem)", "Avanza, Xenia", 150000, 195000, 10),
    P("8991001000097", "Piringan Cakram Depan Innova", "Sistem Rem (Kampas, Piringan, Minyak Rem)", "Innova", 420000, 520000, 2),
    P("8991001000103", "Minyak Rem DOT 3 Prestone 300ml", "Sistem Rem (Kampas, Piringan, Minyak Rem)", "Universal", 25000, 35000, 30),
    P("8991001000110", "Shock Absorber Depan Xenia (KYB)", "Kaki-Kaki & Suspensi", "Xenia, Avanza", 380000, 470000, 4),
    P("8991001000127", "Tie Rod End L300", "Kaki-Kaki & Suspensi", "L300", 95000, 130000, 6),
    P("8991001000134", "Busi Denso Iridium IK20", "Mesin & Pengapian (Busi, Belt, Koil)", "Avanza, Xenia, Brio, Ertiga", 95000, 125000, 40),
    P("8991001000141", "Timing Belt Innova Diesel", "Mesin & Pengapian (Busi, Belt, Koil)", "Innova", 310000, 395000, 5),
    P("8991001000158", "Koil Pengapian Ertiga", "Mesin & Pengapian (Busi, Belt, Koil)", "Ertiga", 450000, 560000, 3),
    P("8991001000165", "Coolant Radiator Prestone 1L", "Sistem Pendingin (Radiator, Coolant, Selang)", "Universal", 35000, 50000, 22),
    P("8991001000172", "Selang Radiator Atas Avanza", "Sistem Pendingin (Radiator, Coolant, Selang)", "Avanza, Xenia", 60000, 85000, 8),
    P("8991001000189", "Aki GS Astra NS40Z", "Kelistrikan, Aki & Lampu", "Avanza, Xenia, Brio, Ertiga", 650000, 780000, 5),
    P("8991001000196", "Lampu Philips H4 12V 60/55W", "Kelistrikan, Aki & Lampu", "Universal", 55000, 80000, 15),
    P("8991001000202", "Wiper Bosch Clear 20\"", "Aksesoris & Wiper", "Universal", 65000, 95000, 12),
    P("8991001000219", "Baut Roda L300 (set 4)", "Baut, Mur & Perlengkapan Bengkel", "L300", 40000, 60000, 0),
  ];
  const PARTS = ["550046269", "08880-83322", "08886-02305", "15601-BZ010", "17801-0L040", "MB220900", "MZ690224", "04465-BZ010", "43512-0K090",
    "DOT3-300", "48510-BZ010", "MB241811", "SK20HR11", "13568-09130", "33400-77M00", "PRS-1L", "16571-BZ030", "NS40Z", "12342", "3397004668", "MB025123"];
  produk.forEach((p, i) => { p.nomorPart = PARTS[i]; p.hargaBengkel = Math.round((p.hargaJual * 0.92) / 500) * 500; });
  const item = (i, qty) => { const p = produk[i]; return { barcode: p.barcode, namaProduk: p.namaProduk, qty, hargaModal: p.hargaModal, hargaJual: p.hargaJual, subtotal: p.hargaJual * qty }; };
  const mk = (n, ago, items, metodeBayar, extra = {}) => {
    const total = items.reduce((a, i) => a + i.subtotal, 0);
    const laba = items.reduce((a, i) => a + (i.hargaJual - i.hargaModal) * i.qty, 0);
    return { idTransaksi: `TRX-DEMO-${String(n).padStart(3, "0")}`, tanggal: new Date(now - ago).toISOString(), items, total, labaKotor: laba, metodeBayar, uangDiterima: total, kembalian: 0, ...extra };
  };
  const penjualan = [
    mk(1, 1 * H, [item(0, 1), item(3, 1)], "Tunai"),
    mk(2, 2 * H, [item(12, 4), item(15, 2)], "QRIS"),
    mk(3, 3 * H, [item(7, 1), item(9, 2)], "Kasbon", { namaPelanggan: "Bengkel Jaya Motor", noHp: "081234567890", dp: 100000, uangDiterima: 100000 }),
    mk(4, 26 * H, [item(3, 3), item(19, 2)], "Transfer", { namaPelanggan: "Bengkel Jaya Motor", noHp: "081234567890" }),
    mk(5, 30 * H, [item(17, 1)], "Kasbon", { namaPelanggan: "Pak Budi (Avanza)", noHp: "085711112222", dp: 0, uangDiterima: 0 }),
    mk(6, 50 * H, [item(12, 4), item(3, 2)], "Tunai"),
    mk(7, 74 * H, [item(0, 2), item(15, 3)], "Tunai"),
    mk(8, 98 * H, [item(10, 2), item(5, 1)], "QRIS", { namaPelanggan: "Pak Budi (Avanza)", noHp: "085711112222" }),
    mk(9, 122 * H, [item(9, 3), item(18, 2)], "Tunai"),
    mk(10, 146 * H, [item(3, 2), item(12, 2)], "Tunai"),
    mk(11, 200 * H, [item(13, 1), item(4, 1)], "Transfer"),
    mk(12, 240 * H, [item(1, 2), item(6, 1)], "Tunai"),
    mk(13, 170 * H, [item(15, 2)], "Tunai", { namaPelanggan: "Bengkel Jaya Motr", noHp: "0812-3456-7890" }),
  ];
  const due = [addDaysISO(14), addDaysISO(-2)];
  const kasbon = penjualan.filter((s) => s.metodeBayar === "Kasbon").map((s, i) => ({
    idKasbon: "KSB-DEMO-00" + (i + 1), idTransaksi: s.idTransaksi, tanggal: s.tanggal, namaPelanggan: s.namaPelanggan, noHp: s.noHp,
    totalHutang: s.total, dibayar: s.dp, sisaHutang: s.total - s.dp, status: "Belum Lunas", jatuhTempo: due[i],
    riwayatBayar: s.dp ? [{ tanggal: s.tanggal, jumlah: s.dp, ket: "DP" }] : [],
  }));
  const pi = (i, qty) => ({ barcode: produk[i].barcode, namaProduk: produk[i].namaProduk, qty, hargaBeli: produk[i].hargaModal, subtotal: qty * produk[i].hargaModal });
  const pembelian = [
    { idPembelian: "BLI-DEMO-001", tanggal: new Date(now - 72 * H).toISOString(), namaSupplier: "PT Sumber Parts", noHpSupplier: "081300001111", noFaktur: "INV-0912", items: [pi(3, 10), pi(12, 12)] },
    { idPembelian: "BLI-DEMO-002", tanggal: new Date(now - 192 * H).toISOString(), namaSupplier: "CV Oli Jaya", noHpSupplier: "081300002222", noFaktur: "", items: [pi(0, 6), pi(15, 10)] },
  ].map((b) => ({ ...b, total: b.items.reduce((a, i) => a + i.subtotal, 0) }));
  return { produk, penjualan, kasbon, pembelian };
};

export const loadDemo = () => {
  const raw = localStorage.getItem(KEY);
  if (raw) return JSON.parse(raw);
  const d = seed();
  localStorage.setItem(KEY, JSON.stringify(d));
  return d;
};

const persist = (d) => localStorage.setItem(KEY, JSON.stringify(d));

export const resetDemo = () => {
  localStorage.removeItem(KEY);
  return loadDemo();
};

export const demoAction = (action, data) => {
  persist(applyAction(loadDemo(), action, data));
  return { status: "success" };
};
