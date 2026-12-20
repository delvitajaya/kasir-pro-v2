import { useState } from "react";
import { Download, QrCode, Smartphone, Monitor, X } from "lucide-react";

export const LINK_DOWNLOAD_ANDROID = [
  "https://",
  "drive.",
  "google.com",
  "/uc?export=download&id=1lilhGMe33kwZKQgiC9yKkObdLvumW0Vt",
].join("");

export const LINK_DOWNLOAD_WINDOWS = [
  "https://",
  "drive.",
  "google.com",
  "/uc?export=download&id=1gW5awP_srk5CCTchvJo3SK7PO0x4efwg",
].join("");

const primaryQrUrl = (targetUrl) =>
  [
    "https://",
    "https://qrserver.com",
    "/v1/create-qr-code/?size=300x300&margin=8&data=",
    encodeURIComponent(targetUrl),
  ].join("");

const backupQrUrl = (targetUrl) =>
  [
    "https://",
    "quickchart.io",
    "/qr?size=300&margin=2&text=",
    encodeURIComponent(targetUrl),
  ].join("");

export default function DownloadQrSection({ compact = false }) {
  const [zoomItem, setZoomItem] = useState(null);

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
      subtitle: "Scan / klik unduh (Offline Ready)",
      url: LINK_DOWNLOAD_WINDOWS,
      icon: Monitor,
      accent: "text-slate-700",
    },
  ];

  const handleImgError = (e, targetUrl) => {
    if (!e.currentTarget.dataset.fallbackUsed) {
      e.currentTarget.dataset.fallbackUsed = "1";
      e.currentTarget.src = backupQrUrl(targetUrl);
    }
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between">
        <p className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
          <QrCode className="h-3.5 w-3.5 text-blue-600" />
          <span>Scan QR Download Aplikasi</span>
        </p>
        <span className="text-[10px] font-semibold text-slate-400">Ketuk QR untuk perbesar</span>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        {items.map((item) => (
          <div
            key={item.id}
            className="flex flex-col items-center rounded-2xl border border-slate-200/90 bg-slate-50/70 p-3 text-center transition-all hover:border-blue-300 hover:bg-white"
          >
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-800">
              <item.icon className={`h-3.5 w-3.5 ${item.accent}`} />
              <span>{item.title}</span>
            </div>

            <button
              type="button"
              onClick={() => setZoomItem(item)}
              title="Klik untuk memperbesar QR Code"
              className="btn-press mt-2 overflow-hidden rounded-xl border border-slate-200 bg-white p-1.5 shadow-2xs"
            >
              <img
                src={primaryQrUrl(item.url)}
                onError={(e) => handleImgError(e, item.url)}
                alt={`QR Download ${item.title}`}
                className={compact ? "h-24 w-24 object-contain" : "h-28 w-28 object-contain"}
              />
            </button>

            <p className="mt-1.5 text-[10px] text-slate-500">{item.subtitle}</p>

            <a
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-press mt-2 inline-flex h-8 w-full items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-bold text-slate-700 hover:border-blue-400 hover:text-blue-700"
            >
              <Download className="h-3 w-3 text-blue-600" /> Unduh Langsung
            </a>
          </div>
        ))}
      </div>

      <p className="text-center text-[10px] leading-relaxed text-slate-500">
        *Android: izinkan <i>&quot;Sumber tidak dikenal / Tetap instal&quot;</i>. Windows: klik{" "}
        <b>More info</b> → <b>Run anyway</b>.
      </p>

      {zoomItem && (
        <div
          onClick={() => setZoomItem(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs rounded-3xl bg-white p-5 text-center shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                QR Unduh {zoomItem.title}
              </span>
              <button
                type="button"
                onClick={() => setZoomItem(null)}
                className="rounded-full bg-slate-100 p-1.5 text-slate-600 hover:bg-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <img
              src={primaryQrUrl(zoomItem.url)}
              onError={(e) => handleImgError(e, zoomItem.url)}
              alt={`QR Besar ${zoomItem.title}`}
              className="mx-auto mt-3 h-56 w-56 rounded-2xl border border-slate-200 bg-white p-2 object-contain"
            />
            <p className="mt-2.5 text-xs font-semibold text-slate-600">
              Arahkan kamera HP ke QR Code di atas untuk mengunduh installer{" "}
              <b>KasirKu Pro</b>.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
