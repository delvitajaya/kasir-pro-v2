import { useEffect, useState } from "react";
import {
  KeyRound,
  Loader2,
  LogIn,
  UserPlus,
  Smartphone,
  Copy,
  Check,
  Briefcase,
  MessageCircle,
  ShieldCheck,
  Eye,
  EyeOff,
  CheckCircle2,
  Sparkles,
  PlayCircle,
  Wifi,
} from "lucide-react";
import { toast } from "sonner";
import {
  clearSavedLicense,
  enterDemoMode,
  getDeviceId,
  getSavedLicense,
  loginStoreAccount,
  registerStoreAccount,
  CENTRAL_SERVER_URL,
} from "../lib/license";
import { applyBusinessPreset, BUSINESS_PRESETS } from "../lib/categories";
import { getOwnerPin, setCashierMode, setOwnerPin } from "../lib/ownerLock";
import { fetchAll, postAction } from "../lib/api";
import { loadSettings, saveSettings } from "../lib/settings";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import DownloadQrSection from "./DownloadQrSection";

const WHATSAPP_ADMIN = "6282283416753";

const HIGHLIGHTS = [
  "Transaksi kasir 0 detik — tetap jalan saat internet mati (Offline-First)",
  "Sinkronisasi real-time multi-perangkat (HP Owner & PC Kasir)",
  "Cetak struk thermal Bluetooth 58mm, laci otomatis & kirim nota WA",
  "Kelola stok, kasbon cicilan, tutup shift kasir & laporan laba bersih",
];

export default function LicenseGate({ children }) {
  const [account, setAccount] = useState(() => getSavedLicense());
  const [mode, setMode] = useState("login");
  const [loginRole, setLoginRole] = useState("kasir");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [namaToko, setNamaToko] = useState("");
  const [jenisUsaha, setJenisUsaha] = useState("otomotif");
  const [ownerPinInput, setOwnerPinInput] = useState("");
  const [productKey, setProductKey] = useState("");
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [copied, setCopied] = useState(false);
  const deviceId = getDeviceId();

  useEffect(() => {
    const onExpired = (e) => {
      setAccount(null);
      setErr(e?.detail || "Sesi berakhir. Silakan login ulang.");
    };
    window.addEventListener("kasir_session_expired", onExpired);
    return () => window.removeEventListener("kasir_session_expired", onExpired);
  }, []);

  const handleStartDemo = () => {
    const demoAcc = enterDemoMode();
    setAccount(demoAcc);
    toast.success("Mode Demo Gratis aktif — silakan coba seluruh fitur kasir!");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErr("");
    if (mode === "register" && (ownerPinInput.trim().length < 4 || ownerPinInput.trim() === "0000")) {
      setErr("PIN Owner wajib minimal 4 angka dan bukan 0000.");
      return;
    }
    if (mode === "login" && loginRole === "owner" && ownerPinInput.trim().length < 4) {
      setErr("Masukkan PIN Owner (minimal 4 angka) untuk masuk sebagai Owner.");
      return;
    }
    setLoading(true);
    try {
      if (mode === "register") {
        const cleanPin = ownerPinInput.trim();
        const saved = await registerStoreAccount({ productKey, username, password, namaToko });
        applyBusinessPreset(jenisUsaha);
        setOwnerPin(cleanPin);
        setCashierMode(false);
        const cur = loadSettings();
        saveSettings({
          ...cur,
          username: saved.username,
          namaToko: saved.namaToko,
          jenisUsaha,
          ownerPin: cleanPin,
          spreadsheetId: saved.spreadsheetId || "",
          apiUrl: CENTRAL_SERVER_URL,
        });
        await postAction(
          { username: saved.username, apiUrl: CENTRAL_SERVER_URL },
          "saveSettings",
          { namaToko: saved.namaToko, jenisUsaha, ownerPin: cleanPin }
        );
        setAccount(saved);
        toast.success(`Toko "${saved.namaToko}" berhasil didaftarkan & database siap!`);
      } else {
        const saved = await loginStoreAccount({ username, password });
        const cur = loadSettings();
        let activePin = cur.ownerPin || getOwnerPin();
        let activeJenisUsaha = cur.jenisUsaha || "otomotif";
        try {
          const remote = await fetchAll({ username: saved.username, apiUrl: CENTRAL_SERVER_URL });
          if (remote?.pengaturan?.ownerPin) {
            activePin = String(remote.pengaturan.ownerPin).trim();
            setOwnerPin(activePin);
          }
          if (remote?.pengaturan?.jenisUsaha) {
            activeJenisUsaha = String(remote.pengaturan.jenisUsaha).trim();
            applyBusinessPreset(activeJenisUsaha);
          }
        } catch {}
        if (loginRole === "owner") {
          const enteredPin = ownerPinInput.trim();
          const verify = await postAction(
            { username: saved.username, apiUrl: CENTRAL_SERVER_URL },
            "verifyOwnerPin",
            { pin: enteredPin }
          );
          if (!verify?.valid) {
            clearSavedLicense(); // Hapus sesi yang terlanjur tersimpan
            setLoading(false);
            setErr(verify?.message || "PIN Owner salah! Periksa kembali PIN yang didaftarkan.");
            return;
          }
          setOwnerPin(enteredPin);
          activePin = enteredPin;
        }
        saveSettings({
          ...cur,
          username: saved.username,
          namaToko: saved.namaToko,
          jenisUsaha: activeJenisUsaha,
          ...(loginRole === "owner" ? { ownerPin: activePin } : {}),
          spreadsheetId: saved.spreadsheetId || cur.spreadsheetId || "",
          apiUrl: CENTRAL_SERVER_URL,
        });
        setCashierMode(loginRole === "kasir");
        setAccount(saved);
        toast.success(
          loginRole === "kasir"
            ? `Masuk sebagai Kasir di ${saved.namaToko}`
            : `Selamat datang kembali, Owner ${saved.namaToko}!`
        );
      }
    } catch (error) {
      setErr(error?.message || "Gagal masuk ke akun toko.");
    } finally {
      setLoading(false);
    }
  };

  const copyDevice = () => {
    navigator.clipboard?.writeText(deviceId);
    setCopied(true);
    toast.success("ID Perangkat disalin");
    setTimeout(() => setCopied(false), 2000);
  };

  if (account) return children;

  const waHref = `${["https://", "wa.me/"].join("")}${WHATSAPP_ADMIN}?text=${encodeURIComponent(
    `Halo Admin KasirKu Pro, saya ingin memesan Product Key / Lisensi aplikasi kasir. ID Perangkat saya: ${deviceId}`
  )}`;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-blue-950 to-slate-900 px-4 py-6 sm:py-10 flex items-center justify-center">
      <div className="w-full max-w-5xl overflow-hidden rounded-3xl border border-white/10 bg-white shadow-2xl lg:grid lg:grid-cols-12">
        <div className="relative flex flex-col justify-between bg-gradient-to-b from-slate-900 via-blue-950 to-slate-950 p-6 text-white sm:p-8 lg:col-span-5 lg:p-10">
          <div>
            <div className="flex items-center gap-3.5">
              <img src="/icon-kasir.png" alt="Logo KasirKu Pro" className="h-14 w-14 rounded-2xl object-cover shadow-lg ring-2 ring-blue-400/50 bg-white/10" />
              <div>
                <span className="inline-flex items-center gap-1 rounded-full bg-blue-500/20 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-blue-300 ring-1 ring-blue-400/30">
                  <Sparkles className="h-3 w-3" /> Hybrid POS System
                </span>
                <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-white">
                  KasirKu <span className="text-blue-400">Pro</span>
                </h2>
              </div>
            </div>

            <p className="mt-5 text-sm leading-relaxed text-slate-300">
              POS serbaguna untuk berbagai jenis usaha — toko retail, minimarket, warung, hingga bengkel. Cepat di kasir, terpantau real-time oleh Owner.
            </p>

            <ul className="mt-6 hidden space-y-3 lg:block">
              {HIGHLIGHTS.map((item, i) => (
                <li key={i} className="flex items-start gap-2.5 text-xs font-medium text-slate-200">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-6 space-y-2.5 rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur-sm">
            <p className="text-xs font-bold text-white">Belum Punya Product Key?</p>
            <p className="text-[11px] text-slate-300">
              Coba langsung simulasi aplikasi gratis atau hubungi admin untuk aktivasi lisensi resmi toko Anda.
            </p>
            <button type="button" onClick={handleStartDemo} className="btn-press flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-white px-4 text-xs font-extrabold text-slate-900 shadow-sm hover:bg-blue-50">
              <PlayCircle className="h-4 w-4 text-blue-600" /> Coba Demo Gratis Sekarang
            </button>
            <a href={waHref} target="_blank" rel="noopener noreferrer" className="btn-press flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 text-xs font-extrabold text-white shadow-sm hover:bg-[#1fb857]">
              <MessageCircle className="h-4 w-4" /> Beli Lisensi Resmi via WhatsApp
            </a>
          </div>
        </div>
        <div className="bg-white p-6 sm:p-8 lg:col-span-7 lg:p-10">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h1 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
                {mode === "login" ? "Masuk ke Toko Anda" : "Aktivasi Lisensi Baru"}
              </h1>
              <p className="mt-0.5 text-xs text-slate-500">
                1 Akun Toko mendukung banyak perangkat Kasir &amp; Owner sekaligus.
              </p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
              <Wifi className="h-3 w-3" /> Offline-First Ready
            </span>
          </div>

          <div className="mt-5 grid grid-cols-2 rounded-xl border border-slate-200 bg-slate-100 p-1 text-xs font-bold">
            <button type="button" onClick={() => { setMode("login"); setErr(""); setOwnerPinInput(""); }} className={`flex items-center justify-center gap-1.5 rounded-lg py-2.5 transition-all ${mode === "login" ? "bg-white text-blue-700 shadow-sm" : "text-slate-500 hover:text-slate-800"}`}>
              <LogIn className="h-3.5 w-3.5" /> Login Toko
            </button>
            <button type="button" onClick={() => { setMode("register"); setErr(""); setOwnerPinInput(""); }} className={`flex items-center justify-center gap-1.5 rounded-lg py-2.5 transition-all ${mode === "register" ? "bg-white text-blue-700 shadow-sm" : "text-slate-500 hover:text-slate-800"}`}>
              <UserPlus className="h-3.5 w-3.5" /> Aktivasi Product Key
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
            {mode === "login" && loginRole === "owner" && (
              <div className="space-y-2.5">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Masuk Sebagai</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button type="button" onClick={() => { setLoginRole("kasir"); setOwnerPinInput(""); setErr(""); setShowForgotPin(false); }} className={`h-10 rounded-xl border text-xs font-extrabold transition-all ${loginRole === "kasir" ? "border-blue-600 bg-blue-600 text-white shadow-sm" : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"}`}>
                      Kasir (Karyawan)
                    </button>
                    <button type="button" onClick={() => { setLoginRole("owner"); setErr(""); }} className={`h-10 rounded-xl border text-xs font-extrabold transition-all ${loginRole === "owner" ? "border-slate-900 bg-slate-900 text-white shadow-sm" : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"}`}>
                      Owner / Pemilik
                    </button>
                  </div>
                </div>
                {loginRole === "owner" && (
                  <div className="space-y-1 rounded-2xl border border-blue-200 bg-blue-50/70 p-3">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-blue-950">PIN Keamanan Owner (4–6 Angka)</label>
                    <div className="relative">
                      <ShieldCheck className="absolute left-3 top-3.5 h-4 w-4 text-blue-600" />
                      <Input type="password" inputMode="numeric" maxLength={6} placeholder="Masukkan PIN Owner" value={ownerPinInput} onChange={(e) => setOwnerPinInput(e.target.value.replace(/\D/g, ""))} className="h-11 bg-white pl-9 font-mono-code text-sm font-extrabold tracking-widest" required />
                    </div>
                  </div>
                )}
              </div>
            )}
            {mode === "register" && (
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Kode Product Key</label>
                  <div className="relative">
                    <KeyRound className="absolute left-3 top-3.5 h-4 w-4 text-slate-400" />
                    <Input placeholder="RVSN-2026-XXXX" value={productKey} onChange={(e) => setProductKey(e.target.value.toUpperCase())} className="h-11 pl-9 font-mono-code text-sm font-extrabold uppercase" required />
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Jenis Usaha</label>
                  <div className="relative">
                    <Briefcase className="absolute left-3 top-3.5 h-4 w-4 text-slate-400" />
                    <select value={jenisUsaha} onChange={(e) => setJenisUsaha(e.target.value)} className="h-11 w-full rounded-xl border border-input bg-white pl-9 pr-3 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600">
                      {Object.entries(BUSINESS_PRESETS).map(([key, val]) => (<option key={key} value={key}>{val.label}</option>))}
                    </select>
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Nama Toko / Usaha</label>
                  <Input placeholder="Contoh: Toko Berkah Jaya" value={namaToko} onChange={(e) => setNamaToko(e.target.value)} className="h-11 text-sm font-semibold" required />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Buat PIN Owner (4–6 Angka)</label>
                  <div className="relative">
                    <ShieldCheck className="absolute left-3 top-3.5 h-4 w-4 text-blue-600" />
                    <Input type="password" inputMode="numeric" maxLength={6} placeholder="Contoh: 123456" value={ownerPinInput} onChange={(e) => setOwnerPinInput(e.target.value.replace(/\D/g, ""))} className="h-11 pl-9 font-mono-code text-sm font-extrabold tracking-widest" required />
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Username Toko</label>
                <Input placeholder="contoh: tokoberkah" value={username} onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/\s/g, ""))} className="h-11 font-mono-code text-sm font-bold" autoComplete="username" required />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Password</label>
                <div className="relative">
                  <Input type={showPass ? "text" : "password"} placeholder="Kata sandi akun" value={password} onChange={(e) => setPassword(e.target.value)} className="h-11 pr-10 text-sm" autoComplete={mode === "login" ? "current-password" : "new-password"} required />
                  <button type="button" onClick={() => setShowPass((v) => !v)} className="absolute right-3 top-3 text-slate-400 hover:text-slate-600" tabIndex={-1}>
                    {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            </div>

            {err && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">{err}</div>
            )}

            <Button type="submit" disabled={loading} className="btn-press h-12 w-full rounded-xl bg-blue-600 text-sm font-extrabold text-white shadow-md shadow-blue-600/20 hover:bg-blue-700">
              {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : mode === "login" ? <LogIn className="mr-2 h-4 w-4" /> : <UserPlus className="mr-2 h-4 w-4" />}
              {loading ? "Memproses..." : mode === "login" ? (loginRole === "owner" ? "Masuk sebagai Owner" : "Masuk sebagai Kasir") : "Daftarkan Toko & Masuk"}
            </Button>
          </form>
{mode === "login" && (
            <div className="mt-3 text-center">
              <a
                href={`${["https://", "wa.me/"].join("")}${WHATSAPP_ADMIN}?text=${encodeURIComponent(
                  `Halo Admin KasirKu Pro, saya lupa Username / Password toko. ID Perangkat saya: ${deviceId}${username ? `, Username: ${username}` : ""}`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-bold text-slate-600 hover:text-slate-900 hover:underline"
              >
                Lupa Username / Password?
              </a>
            </div>
          )}

          <div className="mt-6 space-y-4 border-t border-slate-100 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50 px-3 py-2">
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600">
                <Smartphone className="h-3.5 w-3.5 text-slate-400" />
                <span>ID Perangkat:</span>
              </div>
              <button type="button" onClick={copyDevice} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-mono-code text-[11px] font-bold text-slate-800 hover:bg-slate-100">
                {deviceId}
                {copied ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3 text-slate-400" />}
              </button>
            </div>
            <DownloadQrSection compact />
          </div>
        </div>
      </div>
    </div>
  );
}
