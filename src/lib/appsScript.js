export const APPS_SCRIPT_CODE = String.raw`/**
 * Kasir Toko - Google Apps Script (versi final)
 * Sheet: Produk, Penjualan, Kasbon, Pembelian (dibuat otomatis jika belum ada)
 * Deploy: Terapkan > Deployment baru > Aplikasi Web
 *         Jalankan sebagai: Saya | Akses: Siapa saja
 */
var SHEETS = {
  Produk: ['barcode', 'namaProduk', 'nomorPart', 'kategori', 'tipeMobil', 'hargaModal', 'hargaJual', 'hargaBengkel', 'stok', 'diperbarui'],
  Penjualan: ['idTransaksi', 'tanggal', 'items', 'total', 'totalModal', 'labaKotor', 'metodeBayar', 'jenisHarga',
    'uangDiterima', 'kembalian', 'namaPelanggan', 'noHp', 'dp', 'sisaKasbon', 'idKasbon', 'jatuhTempo'],
  Kasbon: ['idKasbon', 'idTransaksi', 'tanggal', 'namaPelanggan', 'noHp', 'totalHutang',
    'dibayar', 'sisaHutang', 'status', 'riwayatBayar', 'jatuhTempo'],
  Pembelian: ['idPembelian', 'tanggal', 'namaSupplier', 'noHpSupplier', 'noFaktur', 'items', 'total', 'updateModal']
};

function doGet(e) {
  try {
    return json({
      status: 'success',
      produk: readAll('Produk'),
      penjualan: readAll('Penjualan'),
      kasbon: readAll('Kasbon'),
      pembelian: readAll('Pembelian')
    });
  } catch (err) {
    return json({ status: 'error', message: String(err) });
  }
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var body = JSON.parse(e.postData.contents);
    var data = body.data || {};
    switch (body.action) {
      case 'saveProduct': return json(saveProduct(data));
      case 'deleteProduct': return json(deleteProduct(body.barcode || data.barcode));
      case 'createSale': return json(createSale(data));
      case 'payKasbon': return json(payKasbon(data));
      case 'createPurchase': return json(createPurchase(data));
      default: return json({ status: 'error', message: 'Aksi tidak dikenal: ' + body.action });
    }
  } catch (err) {
    return json({ status: 'error', message: String(err) });
  } finally {
    lock.releaseLock();
  }
}

/* ---------- Produk ---------- */
function saveProduct(p) {
  if (!p || !p.barcode) return { status: 'error', message: 'Barcode wajib diisi' };
  p.diperbarui = new Date().toISOString();
  var t = table('Produk');
  var row = findRow(t, 'barcode', p.barcode);
  if (row > 0) writeRow(t, row, p); else appendRow(t, p);
  return { status: 'success', data: p };
}

function deleteProduct(barcode) {
  var t = table('Produk');
  var row = findRow(t, 'barcode', barcode);
  if (row < 0) return { status: 'error', message: 'Produk tidak ditemukan' };
  t.sheet.deleteRow(row);
  return { status: 'success' };
}

/* ---------- Penjualan + stok otomatis ---------- */
function createSale(s) {
  if (!s || !s.idTransaksi) return { status: 'error', message: 'idTransaksi wajib diisi' };
  var items = s.items || [];
  var prod = table('Produk');
  var stokCol = prod.headers.indexOf('stok') + 1;
  items.forEach(function (it) {
    var row = findRow(prod, 'barcode', it.barcode);
    if (row > 0) {
      var cell = prod.sheet.getRange(row, stokCol);
      cell.setValue((Number(cell.getValue()) || 0) - (Number(it.qty) || 0));
    }
  });
  var rec = copy(s);
  rec.items = JSON.stringify(items);
  rec.jatuhTempo = asText(s.jatuhTempo);
  appendRow(table('Penjualan'), rec);

  if (s.metodeBayar === 'Kasbon') {
    var dp = Number(s.dp) || 0;
    var sisa = (Number(s.total) || 0) - dp;
    appendRow(table('Kasbon'), {
      idKasbon: s.idKasbon || ('KSB-' + s.idTransaksi),
      idTransaksi: s.idTransaksi,
      tanggal: s.tanggal,
      namaPelanggan: s.namaPelanggan,
      noHp: s.noHp,
      totalHutang: s.total,
      dibayar: dp,
      sisaHutang: sisa,
      status: sisa <= 0 ? 'Lunas' : 'Belum Lunas',
      riwayatBayar: JSON.stringify(dp > 0 ? [{ tanggal: s.tanggal, jumlah: dp, ket: 'DP' }] : []),
      jatuhTempo: asText(s.jatuhTempo)
    });
  }
  return { status: 'success', data: { idTransaksi: s.idTransaksi } };
}

/* ---------- Pembelian / Barang Masuk (stok bertambah otomatis) ---------- */
function createPurchase(b) {
  if (!b || !b.idPembelian) return { status: 'error', message: 'idPembelian wajib diisi' };
  var items = b.items || [];
  var prod = table('Produk');
  var stokCol = prod.headers.indexOf('stok') + 1;
  var modalCol = prod.headers.indexOf('hargaModal') + 1;
  items.forEach(function (it) {
    var row = findRow(prod, 'barcode', it.barcode);
    if (row < 0) return;
    var cell = prod.sheet.getRange(row, stokCol);
    cell.setValue((Number(cell.getValue()) || 0) + (Number(it.qty) || 0));
    if (b.updateModal && Number(it.hargaBeli) > 0) prod.sheet.getRange(row, modalCol).setValue(Number(it.hargaBeli));
  });
  var rec = copy(b);
  rec.items = JSON.stringify(items);
  rec.noHpSupplier = asText(b.noHpSupplier);
  appendRow(table('Pembelian'), rec);
  return { status: 'success', data: { idPembelian: b.idPembelian } };
}

/* ---------- Kasbon ---------- */
function payKasbon(d) {
  var t = table('Kasbon');
  var row = findRow(t, 'idKasbon', d.idKasbon);
  if (row < 0) return { status: 'error', message: 'Data kasbon tidak ditemukan' };
  var k = readRow(t, row);
  var bayar = Number(d.jumlahBayar) || 0;
  if (bayar <= 0) return { status: 'error', message: 'Jumlah bayar tidak valid' };
  var dibayar = (Number(k.dibayar) || 0) + bayar;
  var sisa = Math.max(0, (Number(k.totalHutang) || 0) - dibayar);
  var riwayat = [];
  try { riwayat = JSON.parse(k.riwayatBayar || '[]'); } catch (x) { riwayat = []; }
  riwayat.push({ tanggal: new Date().toISOString(), jumlah: bayar });
  writeRow(t, row, {
    dibayar: dibayar,
    sisaHutang: sisa,
    status: sisa <= 0 ? 'Lunas' : 'Belum Lunas',
    riwayatBayar: JSON.stringify(riwayat)
  });
  return { status: 'success', data: { idKasbon: d.idKasbon, dibayar: dibayar, sisaHutang: sisa } };
}

/* ---------- Helper ---------- */
function table(name) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(name) || ss.insertSheet(name);
  var need = SHEETS[name];
  var lastCol = sheet.getLastColumn();
  var headers = lastCol ? sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(String) : [];
  need.forEach(function (h) {
    if (headers.indexOf(h) < 0) {
      headers.push(h);
      sheet.getRange(1, headers.length).setValue(h).setFontWeight('bold');
    }
  });
  var bc = headers.indexOf('barcode');
  if (bc >= 0) sheet.getRange(1, bc + 1, sheet.getMaxRows(), 1).setNumberFormat('@');
  return { sheet: sheet, headers: headers };
}

function readAll(name) {
  var t = table(name);
  var last = t.sheet.getLastRow();
  if (last < 2) return [];
  return t.sheet.getRange(2, 1, last - 1, t.headers.length).getValues().map(function (r) {
    return toObj(t.headers, r);
  }).filter(function (o) { return o[t.headers[0]] !== ''; });
}

function readRow(t, row) {
  return toObj(t.headers, t.sheet.getRange(row, 1, 1, t.headers.length).getValues()[0]);
}

function toObj(headers, r) {
  var o = {};
  headers.forEach(function (h, i) {
    o[h] = r[i] instanceof Date ? r[i].toISOString() : r[i];
  });
  return o;
}

function findRow(t, key, value) {
  var col = t.headers.indexOf(key) + 1;
  var last = t.sheet.getLastRow();
  if (!col || last < 2) return -1;
  var vals = t.sheet.getRange(2, col, last - 1, 1).getValues();
  for (var i = 0; i < vals.length; i++) {
    if (String(vals[i][0]).trim() === String(value).trim()) return i + 2;
  }
  return -1;
}

function appendRow(t, obj) {
  t.sheet.appendRow(t.headers.map(function (h) { return obj[h] === undefined ? '' : obj[h]; }));
}

function writeRow(t, row, obj) {
  t.headers.forEach(function (h, i) {
    if (obj[h] !== undefined) t.sheet.getRange(row, i + 1).setValue(obj[h]);
  });
}

function copy(o) { return JSON.parse(JSON.stringify(o)); }

function asText(v) { return v ? "'" + v : ''; }

function json(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
`;
