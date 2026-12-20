import { useState } from "react";
import { toast } from "sonner";
import { Check, ChevronDown, Copy, FileCode2 } from "lucide-react";
import { APPS_SCRIPT_CODE } from "../lib/appsScript";

const copyText = async (text) => {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
  }
};

export default function AppsScriptCode() {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    await copyText(APPS_SCRIPT_CODE);
    setCopied(true);
    toast.success("Kode Apps Script disalin");
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="min-w-0 max-w-full overflow-hidden rounded-xl border bg-slate-50">
      <button type="button" data-testid="apps-script-toggle" onClick={() => setOpen(!open)} className="flex w-full items-center gap-2 px-3 py-3 text-left text-sm font-bold">
        <FileCode2 className="h-4 w-4 text-emerald-700" />
        <span className="flex-1">Kode Google Apps Script (versi final)</span>
        <ChevronDown className={`h-4 w-4 shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="space-y-2 border-t px-3 pb-3 pt-2">
          <ol className="list-decimal space-y-0.5 pl-4 text-xs text-slate-600">
            <li>Buka Google Sheets &gt; Ekstensi &gt; Apps Script, ganti seluruh isi Code.gs dengan kode ini.</li>
            <li>Sheet Produk, Penjualan &amp; Kasbon dibuat otomatis; stok berkurang otomatis saat transaksi.</li>
            <li>Terapkan &gt; Kelola deployment &gt; Edit &gt; Versi baru (URL tetap sama). Akses: Siapa saja.</li>
          </ol>
          <button type="button" data-testid="apps-script-copy-button" onClick={copy}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-slate-900 text-sm font-bold text-white hover:bg-slate-800">
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied ? "Tersalin" : "Salin Kode"}
          </button>
          <pre data-testid="apps-script-code" className="max-h-64 overflow-auto rounded-lg bg-slate-900 p-3 font-mono text-[10.5px] leading-relaxed text-emerald-100">{APPS_SCRIPT_CODE}</pre>
        </div>
      )}
    </div>
  );
}
