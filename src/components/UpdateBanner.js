import { useEffect, useState } from "react";
import { Download, X } from "lucide-react";
import { APP_VERSION } from "../lib/appVersion";

const APP_VERSION = "2.0.0"; // Samakan dengan versi aplikasi yang sedang di-build
const VERSION_URL = "https://kasir-pro-v2-mocha.vercel.app/version.json";

export default function UpdateBanner() {
  const [info, setInfo] = useState(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (!navigator.onLine) return;
    fetch(`${VERSION_URL}?t=${Date.now()}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.version && data.version !== CURRENT_VERSION) {
          setInfo(data);
        }
      })
      .catch(() => {});
  }, []);

  if (!info || dismissed) return null;

  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-xs text-blue-900">
      <div className="min-w-0">
        <p className="font-extrabold">
          Update baru tersedia: v{info.version}{" "}
          <span className="font-normal text-blue-700">(saat ini v{CURRENT_VERSION})</span>
        </p>
        {info.notes && <p className="truncate text-[11px] text-blue-700">{info.notes}</p>}
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        <a
          href={info.exeUrl || info.apkUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 rounded-xl bg-blue-600 px-3 py-1.5 font-extrabold text-white hover:bg-blue-700"
        >
          <Download className="h-3.5 w-3.5" /> Unduh Update
        </a>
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
