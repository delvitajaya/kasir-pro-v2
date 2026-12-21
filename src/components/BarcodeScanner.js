import { useEffect, useRef, useState } from "react";
import { Html5Qrcode, Html5QrcodeSupportedFormats as F } from "html5-qrcode";
import { CheckCircle2, Flashlight, FlashlightOff, Focus, Keyboard, Layers, Loader2, Lock } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "./ui/dialog";
import { Input } from "./ui/input";
import { Button } from "./ui/button";
import { beep } from "../lib/beep";

const FORMATS = [F.EAN_13, F.EAN_8, F.UPC_A, F.UPC_E, F.CODE_128, F.CODE_39, F.QR_CODE];
const TARGET_FOCUS_METERS = 0.12; // 12 cm (rentang ideal 10-15 cm)

function isValidBarcode(code) {
  const s = String(code || "").trim();
  if (!s) return false;

  if (/^\d{13}$/.test(s)) {
    let sum = 0;
    for (let i = 0; i < 12; i++) {
      sum += Number(s[i]) * (i % 2 === 0 ? 1 : 3);
    }
    return (10 - (sum % 10)) % 10 === Number(s[12]);
  }

  if (/^\d{8}$/.test(s)) {
    let sum = 0;
    for (let i = 0; i < 7; i++) {
      sum += Number(s[i]) * (i % 2 === 0 ? 3 : 1);
    }
    return (10 - (sum % 10)) % 10 === Number(s[7]);
  }

  if (/^\d{12}$/.test(s)) {
    let sum = 0;
    for (let i = 0; i < 11; i++) {
      sum += Number(s[i]) * (i % 2 === 0 ? 3 : 1);
    }
    return (10 - (sum % 10)) % 10 === Number(s[11]);
  }

  return s.length >= 4;
}

const Viewfinder = ({ onResult, continuous }) => {
  const [err, setErr] = useState("");
  const [ready, setReady] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [hasTorch, setHasTorch] = useState(false);
  const [digitalZoom, setDigitalZoom] = useState(false);
  const [focusLocked, setFocusLocked] = useState(false);
  const [supportsManualFocus, setSupportsManualFocus] = useState(false);
  const trackRef = useRef(null);
  const cb = useRef(onResult);
  const contRef = useRef(continuous);
  cb.current = onResult;
  contRef.current = continuous;

  const applyMacroLock = async (track) => {
    if (!track) return false;
    const caps = track.getCapabilities ? track.getCapabilities() : {};
    if (caps.focusMode && caps.focusMode.includes("manual") && caps.focusDistance) {
      const minD = caps.focusDistance.min ?? 0.05;
      const maxD = caps.focusDistance.max ?? 1.0;
      const clampedDist = Math.min(Math.max(TARGET_FOCUS_METERS, minD), maxD);
      try {
        await track.applyConstraints({
          advanced: [{ focusMode: "manual", focusDistance: clampedDist }],
        });
        setFocusLocked(true);
        return true;
      } catch {}
    }
    return false;
  };

  useEffect(() => {
    try {
      localStorage.removeItem("kasir_fast_back_cam_id");
    } catch {}

    const scanner = new Html5Qrcode("barcode-reader", {
      formatsToSupport: FORMATS,
      useBarCodeDetectorIfSupported: true,
      verbose: false,
    });

    let done = false;
    let lastAcceptedCode = "";
    let lastAcceptedTime = 0;
    let candidateCode = "";
    let candidateHits = 0;
    let active = true;

    const handleDetected = (text) => {
      const clean = String(text || "").trim();
      if (!clean || !isValidBarcode(clean)) return;

      if (clean === candidateCode) {
        candidateHits += 1;
      } else {
        candidateCode = clean;
        candidateHits = 1;
      }
      if (candidateHits < 2) return;

      const now = Date.now();
      if (contRef.current) {
        if (clean === lastAcceptedCode && now - lastAcceptedTime < 1100) return;
        if (now - lastTimeCheck(lastAcceptedTime, now)) return;
        lastAcceptedCode = clean;
        lastAcceptedTime = now;
        candidateCode = "";
        candidateHits = 0;
        beep();
        cb.current(clean);
      } else {
        if (done) return;
        done = true;
        beep();
        cb.current(clean);
      }
    };

    const lastTimeCheck = (last, now) => now - last < 500;

    const qrboxConfig = (vw, vh) => ({
      width: Math.min(280, Math.floor(vw * 0.82)),
      height: Math.min(120, Math.floor(vh * 0.55)),
    });

    const started = scanner
      .start(
        { facingMode: "environment" },
        {
          fps: 30,
          qrbox: qrboxConfig,
          disableFlip: true,
          videoConstraints: {
            facingMode: "environment",
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
        },
        handleDetected,
        () => {}
      )
      .then(async () => {
        if (!active) return;
        const video = document.querySelector("#barcode-reader video");
        const track = video?.srcObject?.getVideoTracks?.()?.[0] || null;

        if (track) {
          trackRef.current = track;
          const caps = track.getCapabilities ? track.getCapabilities() : {};
          if (caps.torch) setHasTorch(true);

          if (caps.zoom && caps.zoom.max > caps.zoom.min) {
            const targetZoom = Math.min(Math.max(2, caps.zoom.min || 1), caps.zoom.max);
            track.applyConstraints({ advanced: [{ zoom: targetZoom }] }).catch(() => setDigitalZoom(true));
          } else {
            setDigitalZoom(true);
          }

          if (caps.focusMode && caps.focusMode.includes("manual") && caps.focusDistance) {
            setSupportsManualFocus(true);
            await applyMacroLock(track);
          } else if (caps.focusMode && caps.focusMode.includes("continuous")) {
            track.applyConstraints({ advanced: [{ focusMode: "continuous" }] }).catch(() => {});
          }
        }

        if (active) setReady(true);
      })
      .catch((e) => setErr(String(e?.message || e)));

    return () => {
      active = false;
      trackRef.current = null;
      started.then(() => {
        try {
          if (scanner.isScanning) {
            scanner.stop().then(() => scanner.clear()).catch(() => {});
          }
        } catch {}
      });
    };
  }, []);

  const toggleTorch = async () => {
    const track = trackRef.current;
    if (!track) return;
    const next = !torchOn;
    try {
      await track.applyConstraints({ advanced: [{ torch: next }] });
      setTorchOn(next);
    } catch {}
  };

  const toggleFocusMode = async () => {
    const track = trackRef.current;
    if (!track) return;
    if (supportsManualFocus) {
      if (focusLocked) {
        try {
          await track.applyConstraints({ advanced: [{ focusMode: "continuous" }] });
          setFocusLocked(false);
        } catch {}
      } else {
        await applyMacroLock(track);
      }
    } else {
      try {
        await track.applyConstraints({ advanced: [{ focusMode: "single-shot" }] });
        setTimeout(() => {
          track.applyConstraints({ advanced: [{ focusMode: "continuous" }] }).catch(() => {});
        }, 200);
      } catch {}
    }
  };

  return (
    <div className="relative h-[210px] w-full overflow-hidden rounded-2xl bg-slate-900">
      {!ready && !err && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-slate-900 text-xs font-semibold text-blue-200">
          <Loader2 className="h-6 w-6 animate-spin text-blue-400" />
          <span>Membuka kamera...</span>
        </div>
      )}

      <div
        id="barcode-reader"
        data-testid="barcode-reader"
        onClick={toggleFocusMode}
        className={`h-[210px] w-full cursor-pointer overflow-hidden [&_video]:!h-[210px] [&_video]:!w-full [&_video]:!object-cover ${
          ready ? "opacity-100" : "opacity-0"
        } ${digitalZoom ? "[&_video]:scale-150 [&_video]:origin-center" : ""}`}
      />
      {ready && !err && <div className="scan-laser pointer-events-none" />}

      {ready && !err && (
        <div className="absolute left-2.5 top-2.5 z-10 rounded-full bg-black/60 px-2.5 py-1 font-mono text-[11px] font-bold text-blue-200 backdrop-blur-sm">
          {focusLocked ? "Kunci 12cm · 2.0x" : "Auto Fokus · 2.0x"}
        </div>
      )}

      {ready && !err && (
        <div className="absolute right-2.5 top-2.5 z-10 flex gap-1.5">
          <button
            type="button"
            onClick={toggleFocusMode}
            title="Ubah Mode Fokus"
            className={`flex items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-medium backdrop-blur-sm active:scale-95 ${
              focusLocked ? "bg-emerald-500 text-slate-950 font-bold" : "bg-black/60 text-white"
            }`}
          >
            {focusLocked ? <Lock className="h-3.5 w-3.5" /> : <Focus className="h-3.5 w-3.5" />}
            {focusLocked ? "12cm" : "Auto"}
          </button>
          {hasTorch && (
            <button
              type="button"
              onClick={toggleTorch}
              title="Lampu Senter"
              className={`flex items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-medium backdrop-blur-sm active:scale-95 ${
                torchOn ? "bg-amber-400 text-slate-950 font-bold" : "bg-black/60 text-white"
              }`}
            >
              {torchOn ? <Flashlight className="h-3.5 w-3.5" /> : <FlashlightOff className="h-3.5 w-3.5" />}
              {torchOn ? "Flash ON" : "Flash"}
            </button>
          )}
        </div>
      )}

      {err && (
        <p data-testid="scanner-error" className="absolute inset-0 grid place-items-center p-4 text-center text-xs text-white">
          Kamera tidak dapat dibuka: {err}. Izinkan akses kamera atau ketik barcode di bawah.
        </p>
      )}
    </div>
  );
};
export default function BarcodeScanner({
  open,
  onOpenChange,
  onResult,
  title = "Scan Barcode",
  allowContinuous = false,
}) {
  const [manual, setManual] = useState("");
  const [continuous, setContinuous] = useState(allowContinuous);
  const [scanCount, setScanCount] = useState(0);
  const [lastScanned, setLastScanned] = useState("");

  useEffect(() => {
    if (open) {
      setContinuous(allowContinuous);
      setScanCount(0);
      setLastScanned("");
    }
  }, [open, allowContinuous]);

  const closeScanner = () => {
    onOpenChange(false);
  };

  const submit = (code) => {
    const clean = String(code || "").trim();
    if (!clean) return;
    onResult(clean);
    setManual("");
    if (continuous) {
      setScanCount((c) => c + 1);
      setLastScanned(clean);
    } else {
      closeScanner();
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-testid="scanner-dialog" className="max-h-[92dvh] w-[94vw] max-w-md overflow-y-auto p-4 sm:p-6">
        <DialogHeader className="text-left">
          <div className="flex items-center justify-between gap-2 pr-7">
            <DialogTitle className="text-base font-extrabold sm:text-lg">{title}</DialogTitle>
            {allowContinuous && (
              <button
                type="button"
                onClick={() => setContinuous((v) => !v)}
                className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-extrabold transition-colors ${
                  continuous
                    ? "border-emerald-600 bg-emerald-600 text-white"
                    : "border-slate-300 bg-slate-100 text-slate-700"
                }`}
              >
                <Layers className="h-3 w-3" />
                {continuous ? "Scan Banyak: ON" : "1x Scan"}
              </button>
            )}
          </div>
          <DialogDescription className="text-xs">
            {continuous
              ? "Arahkan barcode di jarak 10–15 cm — otomatis masuk keranjang."
              : "Arahkan barcode di jarak 10–15 cm dari kamera."}
          </DialogDescription>
        </DialogHeader>

        {open && <Viewfinder onResult={submit} continuous={continuous} />}

        {continuous && scanCount > 0 && (
          <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-900">
            <span className="flex items-center gap-1.5 truncate">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              <span className="truncate">Terakhir: {lastScanned}</span>
            </span>
            <span className="shrink-0 rounded-full bg-emerald-700 px-2 py-0.5 font-mono text-[11px] text-white">
              {scanCount}x
            </span>
          </div>
        )}

        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            beep();
            submit(manual);
          }}
        >
          <div className="relative flex-1">
            <Keyboard className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              data-testid="scanner-manual-input"
              inputMode="numeric"
              className="h-10 pl-9 font-mono text-sm"
              placeholder="Ketik angka barcode"
              value={manual}
              onChange={(e) => setManual(e.target.value)}
            />
          </div>
          <Button data-testid="scanner-manual-submit" type="submit" className="h-10 px-4 font-bold">
            OK
          </Button>
        </form>

        {continuous && (
          <Button
            type="button"
            onClick={closeScanner}
            className="relative z-30 h-11 w-full bg-emerald-600 text-xs font-extrabold text-white hover:bg-emerald-700"
          >
            Selesai Scan ({scanCount} Barang) &amp; Proses Bayar
          </Button>
        )}
      </DialogContent>
    </Dialog>
  );
}
