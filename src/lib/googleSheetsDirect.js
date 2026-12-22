const CLIENT_ID = ["612710719759-0qfslmot5aojq9cnnt7oltnp9ielsq1q", ".apps.googleusercontent.com"].join("");
const SCOPES = [
  ["https://", "www.", "googleapis.com", "/auth/spreadsheets"].join(""),
  ["https://", "www.", "googleapis.com", "/auth/drive.file"].join(""),
  ["https://", "www.", "googleapis.com", "/auth/userinfo.email"].join(""),
].join(" ");

const TOKEN_KEY = "kasir_google_token";

const URL_USERINFO = ["https://", "www.", "googleapis.com", "/oauth2/v3/userinfo"].join("");
const URL_DRIVE_FILES = ["https://", "www.", "googleapis.com", "/drive/v3/files"].join("");
const URL_SHEETS = ["https://", "sheets.", "googleapis.com", "/v4/spreadsheets"].join("");

const SHEETS_SCHEMA = {
  Produk: ["barcode", "namaProduk", "nomorPart", "kategori", "tipeMobil", "hargaModal", "hargaJual", "hargaBengkel", "stok", "diperbarui"],
  Penjualan: ["idTransaksi", "tanggal", "items", "total", "totalModal", "labaKotor", "metodeBayar", "jenisHarga", "uangDiterima", "kembalian", "namaPelanggan", "noHp", "dp", "sisaKasbon", "idKasbon", "jatuhTempo"],
  Kasbon: ["idKasbon", "idTransaksi", "tanggal", "namaPelanggan", "noHp", "totalHutang", "dibayar", "sisaHutang", "status", "riwayatBayar", "jatuhTempo"],
  Pembelian: ["idPembelian", "tanggal", "namaSupplier", "noHpSupplier", "noFaktur", "items", "total", "updateModal"],
  Keuangan: ["id", "tanggal", "jenis", "kategori", "dompet", "dompetTujuan", "nominal", "catatan", "dibuatPada"],
  Pengaturan: ["key", "value"],
};

const saveToken = (token, expiresIn = 3500) => {
  localStorage.setItem(TOKEN_KEY, JSON.stringify({ token, exp: Date.now() + (expiresIn - 120) * 1000 }));
};

const getValidToken = () => {
  try {
    const raw = JSON.parse(localStorage.getItem(TOKEN_KEY) || "null");
    if (raw && raw.token && raw.exp > Date.now()) return raw.token;
  } catch {}
  return null;
};

const loadGsiScript = () =>
  new Promise((resolve, reject) => {
    if (window.google?.accounts?.oauth2) {
      resolve();
      return;
    }
    const gsiUrl = ["https://", "accounts.google.com", "/gsi/client"].join("");
    let script = document.querySelector(`script[src="${gsiUrl}"]`);
    if (!script) {
      script = document.createElement("script");
      script.src = gsiUrl;
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }
    let tries = 0;
    const timer = setInterval(() => {
      tries += 1;
      if (window.google?.accounts?.oauth2) {
        clearInterval(timer);
        resolve();
      } else if (tries > 40) {
        clearInterval(timer);
        reject(new Error("Gagal memuat Google Login. Pastikan tidak terblokir AdBlock/DNS."));
      }
    }, 150);
  });

export const requestGoogleToken = async (prompt = "") => {
  await loadGsiScript();
  return new Promise((resolve, reject) => {
    const client = window.google.accounts.oauth2.initTokenClient({
      client_id: CLIENT_ID,
      scope: SCOPES,
      callback: (resp) => {
        if (resp.error) {
          reject(new Error(resp.error_description || resp.error));
          return;
        }
        saveToken(resp.access_token, Number(resp.expires_in) || 3500);
        resolve(resp.access_token);
      },
    });
    client.requestAccessToken({ prompt });
  });
};

const ensureToken = async () => {
  const cached = getValidToken();
  if (cached) return cached;
  return requestGoogleToken("");
};

const gFetch = async (url, opts = {}, retry = true) => {
  const token = await ensureToken();
  const res = await fetch(url, {
    ...opts,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...(opts.headers || {}),
    },
  });
  if (res.status === 401 && retry) {
    localStorage.removeItem(TOKEN_KEY);
    await requestGoogleToken("");
    return gFetch(url, opts, false);
  }
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error?.message || `Google API HTTP ${res.status}`);
  return data;
};

export const setupGoogleSpreadsheet = async (namaToko = "Toko Sparepart") => {
  const token = await requestGoogleToken("consent");
  saveToken(token, 3500);

  const userInfo = await gFetch(URL_USERINFO);
  const email = userInfo.email || "";

  const q = encodeURIComponent("name contains 'Database Kasir Sparepart' and mimeType='application/vnd.google-apps.spreadsheet' and trashed=false");
  const found = await gFetch(`${URL_DRIVE_FILES}?q=${q}&fields=files(id,name)&orderBy=modifiedTime desc`);
  let spreadsheetId = found.files && found.files.length > 0 ? found.files[0].id : "";

  if (!spreadsheetId) {
    const created = await gFetch(URL_SHEETS, {
      method: "POST",
      body: JSON.stringify({
        properties: { title: `Database Kasir Sparepart - ${namaToko}` },
        sheets: Object.keys(SHEETS_SCHEMA).map((title) => ({ properties: { title } })),
      }),
    });
    spreadsheetId = created.spreadsheetId;

    const valueRanges = Object.entries(SHEETS_SCHEMA).map(([tab, headers]) => ({
      range: `${tab}!A1`,
      values: [headers],
    }));
    await gFetch(`${URL_SHEETS}/${spreadsheetId}/values:batchUpdate`, {
      method: "POST",
      body: JSON.stringify({ valueInputOption: "RAW", data: valueRanges }),
    });
  }

  return { spreadsheetId, email };
};

const rowsToObjects = (headers, values = []) => {
  if (values.length < 2) return [];
  return values.slice(1).map((r) => {
    const obj = {};
    headers.forEach((h, i) => {
      obj[h] = r[i] !== undefined ? r[i] : "";
    });
    return obj;
  }).filter((o) => o[headers[0]] !== "");
};

export const fetchAllDirect = async (spreadsheetId) => {
  const mainTabs = ["Produk", "Penjualan", "Kasbon", "Pembelian", "Pengaturan"];
  const ranges = mainTabs.map((t) => `ranges=${encodeURIComponent(`${t}!A1:Z`)}`).join("&");
  const res = await gFetch(`${URL_SHEETS}/${spreadsheetId}/values:batchGet?${ranges}`);
  const vr = res.valueRanges || [];

  const produk = rowsToObjects(SHEETS_SCHEMA.Produk, vr[0]?.values);
  const penjualan = rowsToObjects(SHEETS_SCHEMA.Penjualan, vr[1]?.values);
  const kasbon = rowsToObjects(SHEETS_SCHEMA.Kasbon, vr[2]?.values);
  const pembelian = rowsToObjects(SHEETS_SCHEMA.Pembelian, vr[3]?.values);
  const settingRows = rowsToObjects(SHEETS_SCHEMA.Pengaturan, vr[4]?.values);
  const pengaturan = {};
  settingRows.forEach((r) => { if (r.key) pengaturan[r.key] = r.value; });

  let keuangan = [];
  try {
    const keuRes = await gFetch(`${URL_SHEETS}/${spreadsheetId}/values/${encodeURIComponent("Keuangan!A1:Z")}`);
    keuangan = rowsToObjects(SHEETS_SCHEMA.Keuangan, keuRes.values);
  } catch {
    keuangan = [];
  }

  return { status: "success", produk, penjualan, kasbon, pembelian, keuangan, pengaturan };
};

const appendDirect = async (spreadsheetId, tab, obj) => {
  const headers = SHEETS_SCHEMA[tab];
  const row = headers.map((h) => (obj[h] === undefined || obj[h] === null ? "" : obj[h]));
  await gFetch(`${URL_SHEETS}/${spreadsheetId}/values/${encodeURIComponent(`${tab}!A1`)}:append?valueInputOption=USER_ENTERED`, {
    method: "POST",
    body: JSON.stringify({ values: [row] }),
  });
};

const findRowIndexDirect = async (spreadsheetId, tab, keyCol, matchVal) => {
  const colIdx = SHEETS_SCHEMA[tab].indexOf(keyCol);
  if (colIdx < 0) return -1;
  const colLetter = String.fromCharCode(65 + colIdx);
  const res = await gFetch(`${URL_SHEETS}/${spreadsheetId}/values/${encodeURIComponent(`${tab}!${colLetter}1:${colLetter}`)}`);
  const vals = res.values || [];
  for (let i = 1; i < vals.length; i++) {
    if (String(vals[i]?.[0] || "").trim() === String(matchVal).trim()) return i + 1;
  }
  return -1;
};

const updateRowDirect = async (spreadsheetId, tab, rowNum, obj) => {
  const headers = SHEETS_SCHEMA[tab];
  const row = headers.map((h) => (obj[h] === undefined || obj[h] === null ? "" : obj[h]));
  await gFetch(`${URL_SHEETS}/${spreadsheetId}/values/${encodeURIComponent(`${tab}!A${rowNum}`)}?valueInputOption=USER_ENTERED`, {
    method: "PUT",
    body: JSON.stringify({ values: [row] }),
  });
};

export const postActionDirect = async (spreadsheetId, action, data, extra = {}) => {
  if (action === "saveProduct") {
    const p = { ...data, diperbarui: new Date().toISOString() };
    const rowNum = await findRowIndexDirect(spreadsheetId, "Produk", "barcode", p.barcode);
    if (rowNum > 0) await updateRowDirect(spreadsheetId, "Produk", rowNum, p);
    else await appendDirect(spreadsheetId, "Produk", p);
    return { status: "success", data: p };
  }

  if (action === "deleteProduct") {
    const barcode = extra.barcode || data.barcode;
    const rowNum = await findRowIndexDirect(spreadsheetId, "Produk", "barcode", barcode);
    if (rowNum > 0) await updateRowDirect(spreadsheetId, "Produk", rowNum, {});
    return { status: "success" };
  }

  if (action === "createSale") {
    const items = data.items || [];
    const prodRes = await gFetch(`${URL_SHEETS}/${spreadsheetId}/values/${encodeURIComponent("Produk!A1:J")}`);
    const prodList = rowsToObjects(SHEETS_SCHEMA.Produk, prodRes.values);
    for (const it of items) {
      const idx = prodList.findIndex((p) => String(p.barcode).trim() === String(it.barcode).trim());
      if (idx >= 0) {
        const updated = { ...prodList[idx], stok: (Number(prodList[idx].stok) || 0) - (Number(it.qty) || 0) };
        await updateRowDirect(spreadsheetId, "Produk", idx + 2, updated);
      }
    }
    await appendDirect(spreadsheetId, "Penjualan", { ...data, items: JSON.stringify(items) });
    if (data.metodeBayar === "Kasbon") {
      const dp = Number(data.dp) || 0;
      const sisa = (Number(data.total) || 0) - dp;
      await appendDirect(spreadsheetId, "Kasbon", {
        idKasbon: data.idKasbon || `KSB-${data.idTransaksi}`,
        idTransaksi: data.idTransaksi,
        tanggal: data.tanggal,
        namaPelanggan: data.namaPelanggan,
        noHp: data.noHp,
        totalHutang: data.total,
        dibayar: dp,
        sisaHutang: sisa,
        status: sisa <= 0 ? "Lunas" : "Belum Lunas",
        riwayatBayar: JSON.stringify(dp > 0 ? [{ tanggal: data.tanggal, jumlah: dp, ket: "DP" }] : []),
        jatuhTempo: data.jatuhTempo || "",
      });
    }
    return { status: "success" };
  }

  if (action === "createPurchase") {
    const items = data.items || [];
    const prodRes = await gFetch(`${URL_SHEETS}/${spreadsheetId}/values/${encodeURIComponent("Produk!A1:J")}`);
    const prodList = rowsToObjects(SHEETS_SCHEMA.Produk, prodRes.values);
    for (const it of items) {
      const idx = prodList.findIndex((p) => String(p.barcode).trim() === String(it.barcode).trim());
      if (idx >= 0) {
        const updated = {
          ...prodList[idx],
          stok: (Number(prodList[idx].stok) || 0) + (Number(it.qty) || 0),
          ...(data.updateModal && Number(it.hargaBeli) > 0 ? { hargaModal: Number(it.hargaBeli) } : {}),
        };
        await updateRowDirect(spreadsheetId, "Produk", idx + 2, updated);
      }
    }
    await appendDirect(spreadsheetId, "Pembelian", { ...data, items: JSON.stringify(items) });
    return { status: "success" };
  }

  if (action === "payKasbon") {
    const ksbRes = await gFetch(`${URL_SHEETS}/${spreadsheetId}/values/${encodeURIComponent("Kasbon!A1:K")}`);
    const ksbList = rowsToObjects(SHEETS_SCHEMA.Kasbon, ksbRes.values);
    const idx = ksbList.findIndex((k) => String(k.idKasbon).trim() === String(data.idKasbon).trim());
    if (idx < 0) throw new Error("Data kasbon tidak ditemukan");
    const k = ksbList[idx];
    const bayar = Number(data.jumlahBayar) || 0;
    const dibayar = (Number(k.dibayar) || 0) + bayar;
    const sisa = Math.max(0, (Number(k.totalHutang) || 0) - dibayar);
    let riwayat = [];
    try { riwayat = JSON.parse(k.riwayatBayar || "[]"); } catch {}
    riwayat.push({ tanggal: new Date().toISOString(), jumlah: bayar });
    await updateRowDirect(spreadsheetId, "Kasbon", idx + 2, {
      ...k,
      dibayar,
      sisaHutang: sisa,
      status: sisa <= 0 ? "Lunas" : "Belum Lunas",
      riwayatBayar: JSON.stringify(riwayat),
    });
    return { status: "success" };
  }

  if (action === "createFinance") {
    try {
      await appendDirect(spreadsheetId, "Keuangan", data);
    } catch {
      await gFetch(`${URL_SHEETS}/${spreadsheetId}:batchUpdate`, {
        method: "POST",
        body: JSON.stringify({ requests: [{ addSheet: { properties: { title: "Keuangan" } } }] }),
      });
      await appendDirect(spreadsheetId, "Keuangan", {
        id: "id", tanggal: "tanggal", jenis: "jenis", kategori: "kategori",
        dompet: "dompet", dompetTujuan: "dompetTujuan", nominal: "nominal",
        catatan: "catatan", dibuatPada: "dibuatPada",
      });
      await appendDirect(spreadsheetId, "Keuangan", data);
    }
    return { status: "success" };
  }

  if (action === "deleteFinance") {
    const rowNum = await findRowIndexDirect(spreadsheetId, "Keuangan", "id", data.id);
    if (rowNum > 0) await updateRowDirect(spreadsheetId, "Keuangan", rowNum, {});
    return { status: "success" };
  }

  if (action === "saveSettings") {
    for (const k of ["namaToko", "alamatToko", "pesanPenutup", "ownerPin", "qrisImage"]) {
      if (data[k] !== undefined) {
        const rowNum = await findRowIndexDirect(spreadsheetId, "Pengaturan", "key", k);
        if (rowNum > 0) await updateRowDirect(spreadsheetId, "Pengaturan", rowNum, { key: k, value: String(data[k]) });
        else await appendDirect(spreadsheetId, "Pengaturan", { key: k, value: String(data[k]) });
      }
    }
    return { status: "success" };
  }

  return { status: "success" };
};

export const shareSpreadsheetWithEmail = async (spreadsheetId, cashierEmail) => {
  const email = String(cashierEmail || "").trim().toLowerCase();
  if (!email || !email.includes("@")) {
    throw new Error("Masukkan alamat email Gmail kasir yang valid.");
  }
  await gFetch(`${URL_DRIVE_FILES}/${encodeURIComponent(spreadsheetId)}/permissions?sendNotificationEmail=false`, {
    method: "POST",
    body: JSON.stringify({
      type: "user",
      role: "writer",
      emailAddress: email,
    }),
  });
  return { email };
};
