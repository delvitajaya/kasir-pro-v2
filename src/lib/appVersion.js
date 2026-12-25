export const APP_VERSION = "3.2.3";

const LOOP_GUARD_KEY = "kasirku_update_attempted_version";

// Ganti dengan URL Vercel kamu agar versi .exe / .apk bisa cek update ke server
const REMOTE_VERSION_URL = "https://kasir-pro-v2-mocha.vercel.app/version.json";

function getVersionUrl() {
  const isLocalNative =
    typeof window !== "undefined" &&
    (window.location.protocol === "file:" ||
      window.location.protocol === "capacitor:" ||
      window.location.hostname === "localhost");
  return isLocalNative ? REMOTE_VERSION_URL : "/version.json";
}

export async function checkForAppUpdate() {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return { status: "offline", currentVersion: APP_VERSION };
  }

  try {
    const baseUrl = getVersionUrl();
    const res = await fetch(`${baseUrl}?t=${Date.now()}`, {
      cache: "no-store",
      headers: { "Cache-Control": "no-cache" },
    });
    if (!res.ok) {
      return { status: "uptodate", currentVersion: APP_VERSION };
    }
    const remote = await res.json();
    const latestVersion = String(remote?.version || APP_VERSION).trim();

    if (latestVersion === APP_VERSION) {
      try {
        sessionStorage.removeItem(LOOP_GUARD_KEY);
      } catch {}
      return { status: "uptodate", currentVersion: APP_VERSION, latestVersion };
    }

    // Pengaman anti-loop: jika versi ini baru saja memicu reload, jangan ulangi terus
    try {
      if (!isInstalledApp() && sessionStorage.getItem(LOOP_GUARD_KEY) === latestVersion) {
        return { status: "uptodate", currentVersion: APP_VERSION, latestVersion };
      }
    } catch {}

    return {
      status: "available",
      currentVersion: APP_VERSION,
      latestVersion,
      notes: remote?.notes || "",
      apkUrl: remote?.apkUrl || "",
      exeUrl: remote?.exeUrl || "",
    };
  } catch {
    return { status: "error", currentVersion: APP_VERSION };
  }
}

// Aplikasi terpasang (.apk / .exe) membawa filenya sendiri: harus unduh pemasang baru
export function isInstalledApp() {
  return window.location.protocol === "file:" || window.location.protocol === "capacitor:" || window.location.hostname === "localhost";
}

export async function applyAppUpdate(targetVersion = "") {
  try {
    if (targetVersion) {
      sessionStorage.setItem(LOOP_GUARD_KEY, targetVersion);
    }
    if ("serviceWorker" in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.update().catch(() => {})));
    }
    if ("caches" in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
  } catch {}
  window.location.reload();
}
