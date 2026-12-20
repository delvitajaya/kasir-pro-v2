export const APP_VERSION = "2.2.0";

export async function checkForAppUpdate() {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return { status: "offline", currentVersion: APP_VERSION };
  }

  try {
    const res = await fetch(`/version.json?t=${Date.now()}`, {
      cache: "no-store",
      headers: { "Cache-Control": "no-cache" },
    });
    if (!res.ok) {
      return { status: "uptodate", currentVersion: APP_VERSION };
    }
    const remote = await res.json();
    const latestVersion = String(remote?.version || APP_VERSION).trim();
    const hasUpdate = latestVersion !== APP_VERSION;

    return {
      status: hasUpdate ? "available" : "uptodate",
      currentVersion: APP_VERSION,
      latestVersion,
      notes: remote?.notes || "",
    };
  } catch {
    return { status: "error", currentVersion: APP_VERSION };
  }
}

export async function applyAppUpdate() {
  try {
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
