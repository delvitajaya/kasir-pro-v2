import { useEffect, useRef, useState } from "react";
import { Html5Qrcode, Html5QrcodeSupportedFormats as F } from "html5-qrcode";
import { CheckCircle2, Flashlight, FlashlightOff, Focus, Keyboard, Layers, Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "./ui/dialog";
import { Input } from "./ui/input";
import { Button } from "./ui/button";
import { beep } from "../lib/beep";

const FORMATS = [F.EAN_13, F.EAN_8, F.UPC_A, F.UPC_E, F.CODE_128, F.CODE_39, F.QR_CODE];
const NATIVE_FORMATS = ["ean_13", "ean_8", "upc_a", "upc_e", "code_128", "code_39", "qr_code"];

// Validasi checksum EAN-13, EAN-8, dan UPC-A untuk cegah salah baca angka
function isValidChecksum(code) {
  const s = String(code || "").trim();
  if (!/^\d+$/.test(s)) return s.length >= 3 && !/\s/.test(s);

  if (s.length === 13) {
    let sum = 0;
    for (let i = 0; i < 12; i++) sum += Number(s[i]) * (i % 2 === 0 ? 1 : 3);
    return (10 - (sum % 10)) % 10 === Number(s[12]);
  }
  if (s.length === 8) {
    let sum = 0;
    for (let i = 0; i < 7; i++) sum += Number(s[i]) * (i % 2 === 0 ? 3 : 1);
    return (10 - (sum % 10)) % 10 === Number(s[7]);
  }
  if (s.length === 12) {
    let sum = 0;
    for (let i = 0; i < 11; i++) sum += Number(s[i]) * (i % 2 === 0 ? 3 : 1);
    return (10 - (sum % 10)) % 10 === Number(s[11]);
  }
  return s.length >= 3;
}

const Viewfinder = ({ onResult, continuous }) => {
  const [err, setErr] = useState("");
  const [ready, setReady] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [hasTorch, setHasTorch] = useState(false);
  const [zoomLevel, setZoomLevel] = useState(1);
  const [canHardwareZoom, setCanHardwareZoom] = useState(false);
  const trackRef = useRef(null);
  const cb = useRef(onResult);
  const contRef = useRef(continuous);
  cb.current = onResult;
  contRef.current = continuous;

  const triggerRefocus = async () => {
    const track = trackRef.current;
    if (!track) return;
    const caps = track.getCapabilities ? track.getCapabilities() : {};
    if (caps.focusMode) {
      try {
        if (caps.focusMode.includes("single-shot")) {
          await track.applyConstraints({ advanced: [{ focusMode: "single-shot" }] });
        }
        setTimeout(() => {
          if (caps.focusMode.includes("continuous")) {
            track.applyConstraints({ advanced: [{ focusMode: "continuous" }] }).catch(() => {});
          }
        }, 300);
      } catch {}
    }
  };

  useEffect(() => {
    // Hapus cache kamera lama jika sebelumnya sempat tersimpan
    try {
      localStorage.removeItem("kasir_fast_back_cam_id");
    } catch {}

    const scanner = new Html5Qrcode("barcode-reader", {
      formatsToSupport: FORMATS,
      useBarCodeDetectorIfSupported: true,
      experimentalFeatures: { useBarCodeDetectorIfSupported: true },
      verbose: false,
    });

    let done = false;
    let lastAcceptedCode = "";
    let lastAcceptedTime = 0;
    let pendingCode = "";
    let pendingCount = 0;
    let pendingTime = 0;
    let active = true;
    let rafId = null;

    const handleDetected = (text) => {
      const clean = String(text || "").trim();
      if (!clean || !isValidChecksum(clean)) return;

      const now = Date.now();
      // Wajib konfirmasi 2x pembacaan identik dalam 600ms agar tidak salah baca frame blur
      if (clean === pendingCode && now - pendingTime < 600) {
        pendingCount += 1;
      } else {
        pendingCode = clean;
        pendingCount = 1;
      }
      pendingTime = now;
      if (pendingCount < 2) return;

      pendingCount = 0;
      if (contRef.current) {
        if (clean === lastAcceptedCode && now - lastAcceptedTime < 1300) return;
        if (now - lastAcceptedTime < 600) return;
        lastAcceptedCode = clean;
        lastAcceptedTime = now;
        beep();
        cb.current(clean);
      } else {
        if (done) return;
        done = true;
        beep();
        cb.current(clean);
      }
    };

    const startConfig = {
      fps: 20,
      qrbox: (vw, vh) => ({
        width: Math.min(280, Math.floor(vw * 0.82)),
        height: Math.min(120, Math.floor(vh * 0.55)),
      }),
      disableFlip: true,
      videoConstraints: {
        facingMode: { ideal: "environment" },
        width: { ideal: 1280 },
        height: { ideal: 720 },
      },
    };

    const started = scanner
      .start({ facingMode: "environment" }, startConfig, handleDetected, () => {})
      .then(async () => {
        if (!active) return;
        const video = document.querySelector("#barcode-reader video");
        const track = video?.srcObject?.getVideoTracks?.()?.[0] || null;

        if (track) {
          trackRef.current = track;
          const caps = track.getCapabilities ? track.getCapabilities() : {};
          if (caps.torch) setHasTorch(true);

          // Set autofocus ke continuous dulu, jangan paksa zoom 2x di awal agar tidak blur
          if (caps.focusMode && caps.focusMode.includes("continuous")) {
            track.applyConstraints({ advanced: [{ focusMode: "continuous" }] }).catch(() => {});
          }

          if (caps.zoom && caps.zoom.max > caps.zoom.min) {
            setCanHardwareZoom(true);
            setZoomLevel(1);
          }
        }

        if (active) setReady(true);

        if ("BarcodeDetector" in window && video) {
          try {
            const detector = new window.BarcodeDetector({ formats: NATIVE_FORMATS });
            let lastDetect = 0;
            const scanLoop = async (ts) => {
              if (!active) return;
              // Batasi native detect sekitar ~15-20 fps agar CPU & autofocus HP tidak lag
              if (video.readyState >= 2 && ts - lastDetect > 60) {
                lastDetect = ts;
                try {
                  const codes = await detector.detect(video);
                  if (codes && codes.length > 0 && codes[0].rawValue) {
                    handleDetected(codes[0].rawValue);
                  }
                } catch {}
              }
              rafId = requestAnimationFrame(scanLoop);
            };
            rafId = requestAnimationFrame(scanLoop);
          } catch {}
        }
      })
      .catch((e) => setErr(String(e?.message || e)));

    return () => {
      active = false;
      if (rafId) cancelAnimationFrame(rafId);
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

  const toggleZoom = async () => {
    const track = trackRef.current;
    if (!track || !canHardwareZoom) return;
    const caps = track.getCapabilities ? track.getCapabilities() : {};
    if (!caps.zoom) return;
    const next = zoomLevel >= 1.5 ? 1 : Math.min(1.8, caps.zoom.max);
    try {
      await track.applyConstraints({ advanced: [{ zoom: next }] });
      setZoomLevel(next);
    } catch {}
  };

  return (
    <div className="relative h-[230px] w-full overflow-hidden rounded-2xl bg-slate-900">
      {!ready && !err && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-slate-900 text-xs font-semibold text-blue-200">
          <Loader2 className="h-6 w-6 animate-spin text-blue-400" />
          <span>Menyiapkan kamera...</span>
        </div>
      )}

      <div
        id="barcode-reader"
        data-testid="barcode-reader"
        onClick={triggerRefocus}
        className={`h-[230px] w-full cursor-pointer overflow-hidden [&_video]:!h-[230px] [&_video]:!w-full [&_video]:!object-cover ${
          ready ? "opacity-100" : "opacity-0"
        }`}
      />
      {ready && !err && <div className="scan-laser pointer-events-none" />}

      {ready && !err && (
        <div className="absolute left-2.5 top-2.5 z-10 flex gap-1.5">
          <button
            type="button"
            onClick={triggerRefocus}
            className="flex items-center gap-1 rounded-full bg-black/60 px-2.5 py-1.5 text-xs font-bold text-blue-200 backdrop-blur-sm active:scale-95"
          >
            <Focus className="h-3.5 w-3.5" /> Fokus
          </button>
          {canHardwareZoom && (
            <button
              type="button"
              onClick={toggleZoom}
              className="rounded-full bg-black/60 px-2.5 py-1.5 font-mono text-xs font-bold text-white backdrop-blur-sm active:scale-95"
            >
              {zoomLevel.toFixed(1)}x
            </button>
          )}
        </div>
      )}

      {ready && !err && hasTorch && (
        <div className="absolute right-2.5 top-2.5 z-10">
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
              ? "Arahkan barcode sekitar 12–18 cm dari kamera (ketuk layar untuk fokus ulang)."
              : "Arahkan barcode sekitar 12–18 cm dari kamera."}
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
