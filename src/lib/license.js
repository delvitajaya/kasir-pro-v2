import { loadSettings, saveSettings } from "./settings";
import { setCashierMode } from "./ownerLock";

export const CENTRAL_SERVER_URL = [
  "https://",
  "script.",
  "google.com",
  "/macros/s/",
  "AKfycbxZjOkmE5ULpsTCzFZrvgDWLl0h8xep35sCw-SURRBdrX7_4unq9YtVn6ZIcw8gcd9p",
  "/exec",
].join("");

const DEVICE_STORAGE_KEY = "kasir_rvsn_device_id";
const LICENSE_STORAGE_KEY = "kasir_rvsn_license_data";

export function getCurrentPlatform() {
  if (typeof navigator === "undefined") return "WINDOWS";
  const ua = (navigator.userAgent || "").toLowerCase();
  if (/android|iphone|ipad|ipod|mobile/.test(ua)) return "ANDROID";
  return "WINDOWS";
}

export function getDeviceId() {
  let id = localStorage.getItem(DEVICE_STORAGE_KEY);
  if (!id) {
    const rand = Math.random().toString(36).substring(2, 8).toUpperCase();
    const stamp = Date.now().toString(36).slice(-4).toUpperCase();
    id = `DEV-${stamp}${rand}`;
    localStorage.setItem(DEVICE_STORAGE_KEY, id);
  }
  return id;
}

export function getSavedLicense() {
  try {
    const raw = JSON.parse(localStorage.getItem(LICENSE_STORAGE_KEY) || "null");
    if (!raw || !raw.username || !raw.valid) return null;
    if (raw.expiredAt && raw.expiredAt !== "SELAMANYA") {
      const exp = new Date(`${raw.expiredAt}T23:59:59`);
      if (!Number.isNaN(exp.getTime()) && new Date() > exp) return null;
    }
    return raw;
  } catch {
    return null;
  }
}

export function getSessionToken() {
  const saved = getSavedLicense();
  return saved?.token ? String(saved.token).trim() : "";
}

export function clearSavedLicense() {
  localStorage.removeItem(LICENSE_STORAGE_KEY);
}

export function enterDemoMode() {
  const deviceId = getDeviceId();
  const demoAccount = {
    valid: true,
    token: "DEMO-TOKEN",
    username: "demo_kasirku",
    namaToko: "Toko Demo KasirKu Pro",
    productKey: "DEMO-MODE",
    spreadsheetId: "",
    deviceId,
    expiredAt: "SELAMANYA",
    maxDevices: 1,
    usedDevices: 1,
    allowedPlatform: "ALL",
    demo: true,
    checkedAt: Date.now(),
  };
  localStorage.setItem(LICENSE_STORAGE_KEY, JSON.stringify(demoAccount));

  const currentSettings = loadSettings();
  saveSettings({
    ...currentSettings,
    username: "demo_kasirku",
    namaToko: "Toko Demo KasirKu Pro",
    alamatToko: "Jl. Raya Sudirman No. 88 - 08123456789",
    pesanPenutup: "Terima kasih telah mencoba KasirKu Pro!",
    demo: true,
  });
  setCashierMode(false);
  return demoAccount;
}

// Dikirim via POST agar password tidak tercatat di URL / riwayat browser
async function callAuthApi(payloadObj) {
  const res = await fetch(CENTRAL_SERVER_URL, {
    method: "POST",
    redirect: "follow",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify(payloadObj),
  });
  if (!res.ok) throw new Error(`Gagal menghubungi server akun (HTTP ${res.status})`);
  const data = await res.json();
  if (!data.valid) throw new Error(data.message || "Autentikasi gagal.");
  return data;
}

export async function registerStoreAccount({ productKey, username, password, namaToko }) {
  const deviceId = getDeviceId();
  const platform = getCurrentPlatform();
  const data = await callAuthApi({
    action: "register",
    productKey: String(productKey || "").trim().toUpperCase(),
    username: String(username || "").trim().toLowerCase(),
    password: String(password || "").trim(),
    namaToko: String(namaToko || "").trim(),
    deviceId,
    platform,
  });

  const saved = {
    valid: true,
    token: data.token || "",
    username: data.username,
    namaToko: data.namaToko,
    productKey: data.productKey,
    spreadsheetId: data.spreadsheetId || "",
    deviceId,
    expiredAt: "SELAMANYA",
    maxDevices: Number(data.maxDevices) || 2,
    usedDevices: Number(data.usedDevices) || 1,
    allowedPlatform: String(data.allowedPlatform || "ALL").toUpperCase(),
    checkedAt: Date.now(),
  };
  localStorage.setItem(LICENSE_STORAGE_KEY, JSON.stringify(saved));

  const currentSettings = loadSettings();
  saveSettings({
    ...currentSettings,
    username: data.username,
    namaToko: data.namaToko,
    spreadsheetId: data.spreadsheetId || "",
    apiUrl: CENTRAL_SERVER_URL,
    demo: false,
  });
  return saved;
}

export async function loginStoreAccount({ username, password }) {
  const deviceId = getDeviceId();
  const platform = getCurrentPlatform();
  const data = await callAuthApi({
    action: "login",
    username: String(username || "").trim().toLowerCase(),
    password: String(password || "").trim(),
    deviceId,
    platform,
  });

  const saved = {
    valid: true,
    role: data.role || "owner",
    ownerDirect: !!data.ownerDirect,
    token: data.token || "",
    username: data.username,
    namaToko: data.namaToko,
    productKey: data.productKey,
    spreadsheetId: data.spreadsheetId || "",
    deviceId,
    expiredAt: "SELAMANYA",
    maxDevices: Number(data.maxDevices) || 2,
    usedDevices: Number(data.usedDevices) || 1,
    allowedPlatform: String(data.allowedPlatform || "ALL").toUpperCase(),
    checkedAt: Date.now(),
  };
  localStorage.setItem(LICENSE_STORAGE_KEY, JSON.stringify(saved));

  const currentSettings = loadSettings();
  saveSettings({
    ...currentSettings,
    username: data.username,
    namaToko: data.namaToko,
    spreadsheetId: data.spreadsheetId || "",
    apiUrl: CENTRAL_SERVER_URL,
    demo: false,
  });
  return saved;
}

export async function bindSheetToAccount() {
  return;
}
