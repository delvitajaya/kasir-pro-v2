import { useEffect, useState } from "react";
import { Download, RefreshCw, X } from "lucide-react";
import { APP_VERSION, checkForAppUpdate, applyAppUpdate } from "../lib/appVersion";

export default function UpdateBanner() {
  const [info, setInfo] = useState(null);
  const [dismissed, setDismissed] = useState(false);

  const isLocalNative =
    typeof window !== "undefined" &&
    (window.location.protocol === "file:" ||
      window.location.protocol === "capacitor:" ||
      window.location.hostname === "localhost");

  useEffect(() => {
    let active = true;
    checkForAppUpdate().then((res) => {
      if (active && res?.status === "available") {
        setInfo(res);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  if (!info || dismissed) return null;

  const downloadUrl = info.exeUrl || info.apkUrl;

  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-xs text-blue-900">
      <div className="min-w-0">
        <p className="font-extrabold">
          Update baru tersedia: v{info.latestVersion}{" "}
          <span className="font-normal text-blue-700">(saat ini v{APP_VERSION})</span>
        </p>
        {info.notes && (
          <p className="truncate text-[11px] text-blue-700">{info.notes}</p>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        {isLocalNative && downloadUrl ? (
          <a
            href={downloadUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 rounded-xl bg-blue-600 px-3 py-1.5 font-extrabold text-white hover:bg-blue-700"
          >
            <Download className="h-3.5 w-3.5" /> Unduh Update
          </a>
        ) : (
          <button
            type="button"
            onClick={() => applyAppUpdate(info.latestVersion)}
            className="inline-flex items-center gap-1 rounded-xl bg-blue-600 px-3 py-1.5 font-extrabold text-white hover:bg-blue-700"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Perbarui Sekarang
          </button>
        )}
        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="rounded-lg p-1 text-blue-600 hover:bg-blue-100"
          title="Tutup sementara"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
