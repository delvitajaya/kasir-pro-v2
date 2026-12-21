import { rupiah, tanggalID, tglID } from "./format";

const W = 32;
const money = (n) => Math.round(Number(n) || 0).toLocaleString("id-ID");
const lr = (l, r) => {
  const space = W - l.length - r.length;
  return space > 0 ? l + " ".repeat(space) + r : `${l}\n${" ".repeat(Math.max(0, W - r.length))}${r}`;
};
const center = (s) => (s.length >= W ? s : " ".repeat(Math.floor((W - s.length) / 2)) + s);
const line = "-".repeat(W);

export const receiptLines = (sale, settings) => {
  const out = [];
  out.push({ t: settings.namaToko, center: true, bold: true });
  if (settings.alamatToko) out.push({ t: settings.alamatToko, center: true });
  out.push({ t: line });
  out.push({ t: lr("No", sale.idTransaksi) });
  out.push({ t: lr("Tgl", tanggalID(sale.tanggal)) });
  out.push({ t: line });
  sale.items.forEach((i) => {
    out.push({ t: i.namaProduk.slice(0, W) });
    out.push({ t: lr(`  ${i.qty} x ${money(i.hargaJual)}`, money(i.qty * i.hargaJual)) });
  });
  out.push({ t: line });
  out.push({ t: lr("TOTAL", money(sale.total)), bold: true });
  out.push({ t: lr("Bayar", sale.metodeBayar) });
  if (sale.jenisHarga === "Bengkel") out.push({ t: lr("Harga", "Member/Grosir") });
  if (sale.metodeBayar !== "Kasbon" && sale.namaPelanggan) out.push({ t: lr("Pelanggan", String(sale.namaPelanggan).slice(0, 20)) });
  if (sale.metodeBayar === "Tunai") {
    out.push({ t: lr("Diterima", money(sale.uangDiterima)) });
    out.push({ t: lr("Kembali", money(sale.kembalian)) });
  }
  if (sale.metodeBayar === "Kasbon") {
    out.push({ t: lr("Pelanggan", String(sale.namaPelanggan).slice(0, 20)) });
    out.push({ t: lr("DP", money(sale.dp)) });
    out.push({ t: lr("Sisa Kasbon", money(sale.sisaKasbon)), bold: true });
    if (sale.jatuhTempo) out.push({ t: lr("Jatuh Tempo", tglID(sale.jatuhTempo)) });
  }
  out.push({ t: line });
  if (settings.pesanPenutup) out.push({ t: settings.pesanPenutup, center: true });
  return out;
};

export const receiptText = (sale, settings) =>
  receiptLines(sale, settings).map((l) => (l.center ? center(l.t) : l.t)).join("\n");

export const whatsappText = (sale, settings) => {
  const rows = [
    `*${settings.namaToko}*`,
    settings.alamatToko,
    `No: ${sale.idTransaksi}`,
    `Tanggal: ${tanggalID(sale.tanggal)}`,
    "------------------------------",
    ...sale.items.map((i) => `${i.namaProduk}\n  ${i.qty} x ${rupiah(i.hargaJual)} = ${rupiah(i.qty * i.hargaJual)}`),
    "------------------------------",
    `*TOTAL: ${rupiah(sale.total)}*`,
    `Metode Bayar: ${sale.metodeBayar}`,
  ];
  if (sale.jenisHarga === "Bengkel") rows.push("Harga: Member/Grosir");
  if (sale.metodeBayar !== "Kasbon" && sale.namaPelanggan) rows.push(`Pelanggan: ${sale.namaPelanggan}`);
  if (sale.metodeBayar === "Tunai") rows.push(`Diterima: ${rupiah(sale.uangDiterima)}`, `Kembalian: ${rupiah(sale.kembalian)}`);
  if (sale.metodeBayar === "Kasbon") rows.push(`Pelanggan: ${sale.namaPelanggan}`, `DP: ${rupiah(sale.dp)}`, `*Sisa Kasbon: ${rupiah(sale.sisaKasbon)}*`, sale.jatuhTempo ? `Jatuh Tempo: ${tglID(sale.jatuhTempo)}` : "");
  if (settings.pesanPenutup) rows.push("", settings.pesanPenutup);
  return rows.filter((r) => r !== undefined && r !== "").join("\n");
};

const ESC = 0x1b, GS = 0x1d;
// Perintah standar ESC/POS untuk membuka laci kasir RJ11 (Pin 2 & Pin 5)
const DRAWER_KICK_BYTES = [ESC, 0x70, 0x00, 0x19, 0xfa, ESC, 0x70, 0x01, 0x19, 0xfa];

const enc = (s) => Array.from(s.normalize("NFD").replace(/[\u0300-\u036f]/g, "")).map((c) => { const x = c.charCodeAt(0); return x < 128 ? x : 63; });

export const escposBytes = (sale, settings, openDrawer = true) => {
  const b = [ESC, 0x40];
  if (openDrawer) b.push(...DRAWER_KICK_BYTES);
  receiptLines(sale, settings).forEach((l) => {
    b.push(ESC, 0x61, l.center ? 1 : 0, ESC, 0x45, l.bold ? 1 : 0);
    b.push(...enc(l.t), 0x0a);
  });
  b.push(ESC, 0x61, 0, 0x0a, 0x0a, 0x0a, GS, 0x56, 0x42, 0x00);
  return new Uint8Array(b);
};

const SERVICES = [
  "000018f0-0000-1000-8000-00805f9b34fb",
  "e7810a71-73ae-499d-8c15-faa9aef0c3f2",
  "49535343-fe7d-4ae5-8fa9-9fafd205e455",
  "0000ff00-0000-1000-8000-00805f9b34fb",
  "0000fee7-0000-1000-8000-00805f9b34fb",
];

let cachedChar = null;
let cachedSerialPort = null;

const findWritable = async (server) => {
  const services = await server.getPrimaryServices();
  for (const s of services) {
    for (const c of await s.getCharacteristics()) {
      if (c.properties.write || c.properties.writeWithoutResponse) return c;
    }
  }
  throw new Error("Karakteristik printer tidak ditemukan");
};

export const printBluetooth = async (bytes) => {
  if (!cachedChar || !cachedChar.service.device.gatt.connected) {
    const device = await navigator.bluetooth.requestDevice({ acceptAllDevices: true, optionalServices: SERVICES });
    const server = await device.gatt.connect();
    cachedChar = await findWritable(server);
  }
  for (let i = 0; i < bytes.length; i += 100) {
    const chunk = bytes.slice(i, i + 100);
    if (cachedChar.properties.writeWithoutResponse) await cachedChar.writeValueWithoutResponse(chunk);
    else await cachedChar.writeValue(chunk);
  }
};

export const openCashDrawer = async (silent = false) => {
  const kick = new Uint8Array([ESC, 0x40, ...DRAWER_KICK_BYTES]);

  // 1. Jika Bluetooth sudah tersambung
  if (cachedChar && cachedChar.service.device.gatt.connected) {
    await printBluetooth(kick);
    return "Bluetooth";
  }

  // 2. Jika USB/Serial sudah tersambung
  if (cachedSerialPort && cachedSerialPort.writable) {
    const writer = cachedSerialPort.writable.getWriter();
    try {
      await writer.write(kick);
    } finally {
      writer.releaseLock();
    }
    return "USB/Serial";
  }

  // Jika mode otomatis (silent), jangan paksa buka pop-up pairing
  if (silent) return null;

  // 3. Mode manual (klik tombol Laci / F9): minta izin sambungkan perangkat
  if ("serial" in navigator) {
    cachedSerialPort = await navigator.serial.requestPort();
    await cachedSerialPort.open({ baudRate: 9600 });
    const writer = cachedSerialPort.writable.getWriter();
    try {
      await writer.write(kick);
    } finally {
      writer.releaseLock();
    }
    return "USB/Serial";
  }

  if (navigator.bluetooth) {
    await printBluetooth(kick);
    return "Bluetooth";
  }

  throw new Error("Hubungkan printer thermal Bluetooth atau USB/COM terlebih dahulu.");
};

export const printRawBT = (bytes) => {
  let bin = "";
  bytes.forEach((x) => { bin += String.fromCharCode(x); });
  window.location.href = `intent:base64,${btoa(bin)}#Intent;scheme=rawbt;package=ru.a402d.rawbtprinter;end;`;
};

export const isAndroid = () => /android/i.test(navigator.userAgent);
