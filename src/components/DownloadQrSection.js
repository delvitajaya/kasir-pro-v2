import { useState } from "react";
import { Download, QrCode, Smartphone, Monitor, X } from "lucide-react";

export const LINK_DOWNLOAD_ANDROID = [
  "https://",
  "drive.",
  "google.com",
  "/uc?export=download&id=1hPXpbBKQzyIjP9_-IWx3cANJYdIvBfyw",
].join("");

export const LINK_DOWNLOAD_WINDOWS = [
  "https://",
  "drive.",
  "google.com",
  "/uc?export=download&id=1JIKzsrQwhdJnmnSqV4bLcP-9hbwEZ3BL",
].join("");

const primaryQrUrl = (targetUrl) =>
  `https://qrserver.com{encodeURIComponent(
    targetUrl
  )}`;

const backupQrUrl = (targetUrl) =>
  `https://quickchart.io{encodeURIComponent(targetUrl)}`;

export default function DownloadQrSection() {
  const [modalOpen, setModalOpen] = useState(false);

  const items = [
    {
      id: "android",
      title: "Android (.APK)",
      subtitle: "Scan kamera HP (Offline Ready)",
      url: LINK_DOWNLOAD_ANDROID,
      icon: Smartphone,
      accent: "text-blue-600",
    },
    {
      id: "windows",
      title: "Windows (.EXE)",
      subtitle: "PC / Laptop (Offline Ready)",
      url: LINK_DOWNLOAD_WINDOWS,
      icon: Monitor,
      accent: "text-slate-800",
    },
  ];

  const handleImgError = (e, targetUrl) => {
    if (!e.currentTarget.dataset.fallbackUsed) {
      e.currentTarget.dataset.fallbackUsed = "1";
      e.currentTarget.src = backupQrUrl(targetUrl);
    }
  };
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200/90 bg-slate-50 px-3.5 py-2.5">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
          <QrCode className="h-4 w-4 text-blue-600" />
          <span>Aplikasi Offline (HP &amp; PC)</span>
        </div>
        <div className="flex items-center gap-1.5">
          <a
            href={LINK_DOWNLOAD_ANDROID}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-press inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-extrabold text-slate-700 hover:border-blue-400 hover:text-blue-700"
          >
            <Smartphone className="h-3 w-3 text-blue-600" /> .APK
          </a>
          <a
            href={LINK_DOWNLOAD_WINDOWS}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-press inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-extrabold text-slate-700 hover:border-blue-400 hover:text-blue-700"
          >
            <Monitor className="h-3 w-3 text-slate-700" /> .EXE
          </a>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="btn-press inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1 text-[11px] font-extrabold text-white hover:bg-blue-700"
          >
            <QrCode className="h-3 w-3" /> Scan QR
          </button>
        </div>
      </div>

      {modalOpen && (
        <div
          onClick={() => setModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-white p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b pb-3">
              <span className="text-sm font-extrabold text-slate-900">
                Download &amp; Scan QR Installer Offline
              </span>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-full bg-slate-100 p-1.5 text-slate-600 hover:bg-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col items-center rounded-2xl border border-slate-200 bg-slate-50 p-3 text-center"
                >
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-800">
                    <item.icon className={`h-3.5 w-3.5 ${item.accent}`} />
                    <span>{item.title}</span>
                  </div>
                  <img
                    src={primaryQrUrl(item.url)}
                    onError={(e) => handleImgError(e, item.url)}
                    alt={`QR ${item.title}`}
                    className="mt-2 h-28 w-28 rounded-xl border bg-white p-1.5 object-contain"
                  />
                  <p className="mt-1.5 text-[10px] text-slate-500">{item.subtitle}</p>
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-press mt-2 inline-flex h-8 w-full items-center justify-center gap-1 rounded-lg bg-slate-900 text-[11px] font-bold text-white hover:bg-slate-800"
                  >
                    <Download className="h-3 w-3" /> Unduh
                  </a>
                </div>
              ))}
            </div>

            <p className="mt-3 text-center text-[10px] leading-relaxed text-slate-500">
              *Android: izinkan <i>&quot;Sumber tidak dikenal&quot;</i>. Windows: klik{" "}
              <b>More info</b> → <b>Run anyway</b>.
            </p>
          </div>
        </div>
      )}
    </>
  );
}
