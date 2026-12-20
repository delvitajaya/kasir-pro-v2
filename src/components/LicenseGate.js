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
  Download,
  MessageCircle,
  ShieldCheck,
  FlaskConical,
  Eye,
  EyeOff,
  CheckCircle2,
  Sparkles,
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

const LINK_DOWNLOAD_ANDROID = [
  "https://",
  "drive.",
  "google.com",
  "/uc?export=download&id=15XkQOL46iNIVTyj9FNnzZoeAZX74cPch",
].join("");

const LINK_DOWNLOAD_WINDOWS = [
  "https://",
  "drive.",
  "google.com",
  "/file/d/1dhGabr65gRgMbJXaLcgpRMm6uP2eiuz0/view?usp=sharing",
].join("");

const WHATSAPP_ADMIN = "6282283416753";

const HIGHLIGHTS = [
  "Transaksi kilat, dukung barcode kamera & scanner USB",
  "Cetak struk thermal Bluetooth 58mm & kirim nota WA",
  "Database Google Sheets otomatis & aman per toko",
  "Kelola stok, kasbon pelanggan & laba bersih real-time",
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
    const existing = getSavedLicense();
    if (!existing || existing.demo || !existing.password || !navigator.onLine) return;
    loginStoreAccount({ username: existing.username, password: existing.password })
      .then((fresh) => {
        setAccount(fresh);
        const cur = loadSettings();
        saveSettings({
          ...cur,
          username: fresh.username,
          namaToko: fresh.namaToko,
          spreadsheetId: fresh.spreadsheetId || cur.spreadsheetId || "",
          apiUrl: CENTRAL_SERVER_URL,
          demo: false,
        });
      })
      .catch((e) => {
        const msg = e?.message || "";
        if (
          msg.includes("dinonaktifkan") ||
          msg.includes("habis") ||
          msg.includes("tidak valid") ||
          msg.includes("maksimal")
        ) {
          clearSavedLicense();
          setAccount(null);
          setErr(msg);
        }
      });
  }, []);

  const handleEnterDemo = () => {
    const demoAcc = enterDemoMode();
    setAccount(demoAcc);
    toast.success("Masuk ke Mode Demo KasirKu Pro! Silakan coba semua fitur.");
  };
  const handleSubmit = async (e) => {
    e.preventDefault();
    setErr("");
    if (mode === "register" && ownerPinInput.trim().length < 4) {
      setErr("PIN Owner wajib diisi minimal 4 angka.");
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
          demo: false,
        });
        await postAction(
          { username: saved.username, apiUrl: CENTRAL_SERVER_URL, demo: false },
          "saveSettings",
          { namaToko: saved.namaToko, ownerPin: cleanPin }
        );
        setAccount(saved);
        toast.success(`Toko "${saved.namaToko}" berhasil didaftarkan & database siap!`);
      } else {
        const saved = await loginStoreAccount({ username, password });
        const cur = loadSettings();
        let activePin = cur.ownerPin || getOwnerPin();
        try {
          const remote = await fetchAll({
            username: saved.username,
            apiUrl: CENTRAL_SERVER_URL,
            demo: false,
          });
          if (remote?.pengaturan?.ownerPin) {
            activePin = String(remote.pengaturan.ownerPin).trim();
            setOwnerPin(activePin);
          }
        } catch {}

        if (loginRole === "owner") {
          const enteredPin = ownerPinInput.trim();
          if (!activePin || activePin === "0000") {
            setOwnerPin(enteredPin);
            activePin = enteredPin;
          } else if (enteredPin !== activePin) {
            setLoading(false);
            setErr("PIN Owner salah! Periksa kembali PIN yang didaftarkan.");
            return;
          }
        }
        saveSettings({
          ...cur,
          username: saved.username,
          namaToko: saved.namaToko,
          ownerPin: activePin,
          spreadsheetId: saved.spreadsheetId || cur.spreadsheetId || "",
          apiUrl: CENTRAL_SERVER_URL,
          demo: false,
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
    `Halo Admin KasirKu Pro, saya ingin membeli Product Key lisensi aplikasi kasir. ID Perangkat saya: ${deviceId}`
  )}`;

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#1e1b4b] via-[#831843] to-[#c2410c] px-4 py-6 sm:py-10 flex items-center justify-center">
      <div className="w-full max-w-5xl overflow-hidden rounded-3xl border border-white/15 bg-white shadow-2xl lg:grid lg:grid-cols-12">
        <div className="relative flex flex-col justify-between bg-gradient-to-br from-[#1e1b4b] via-[#9d174d] to-[#ea580c] p-6 text-white sm:p-8 lg:col-span-5 lg:p-10">
          <div>
            <div className="flex items-center gap-3.5">
              <img
                src="/icon-kasir.png"
                alt="Logo KasirKu Pro"
                className="h-14 w-14 rounded-2xl object-cover shadow-lg ring-2 ring-amber-300/70 bg-white/10"
              />
              <div>
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-300/20 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-200 ring-1 ring-amber-300/40">
                  <Sparkles className="h-3 w-3" /> Cloud POS System
                </span>
                <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-white">
                  KasirKu <span className="text-amber-300">Pro</span>
                </h2>
              </div>
            </div>

            <p className="mt-5 text-sm leading-relaxed text-pink-100/90">
              Aplikasi kasir modern serba bisa untuk toko retail, minimarket, maupun bengkel. Kelola penjualan, stok, dan kasbon langsung dari HP atau Laptop.
            </p>

            <ul className="mt-6 hidden space-y-3 lg:block">
              {HIGHLIGHTS.map((item, i) => (
                <li key={i} className="flex items-start gap-2.5 text-xs font-medium text-white/95">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-6 rounded-2xl border border-white/20 bg-black/25 p-4 backdrop-blur-sm">
            <p className="text-xs font-bold text-amber-200">Belum punya lisensi toko?</p>
            <p className="mt-0.5 text-[11px] text-pink-100/80">
              Coba simulasi transaksi, cetak struk &amp; laporan secara gratis tanpa daftar.
            </p>
            <button
              type="button"
              onClick={handleEnterDemo}
              data-testid="enter-demo-button"
              className="btn-press mt-3 flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 text-xs font-extrabold text-slate-950 shadow-md hover:bg-amber-300"
            >
              <FlaskConical className="h-4 w-4" /> Coba Mode Demo Gratis
            </button>
          </div>
        </div>
        <div className="bg-white p-6 sm:p-8 lg:col-span-7 lg:p-10">
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
              {mode === "login" ? "Masuk ke Toko Anda" : "Aktivasi Lisensi Toko Baru"}
            </h1>
            <p className="mt-0.5 text-xs text-slate-500">
              1 Username terkunci untuk 1 Toko &amp; 1 Database Cloud otomatis.
            </p>
          </div>

          <div className="mt-5 grid grid-cols-2 rounded-xl border border-slate-200 bg-slate-100 p-1 text-xs font-bold">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setErr("");
                setOwnerPinInput("");
              }}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-2.5 transition-all ${
                mode === "login"
                  ? "bg-white text-blue-700 shadow-sm"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <LogIn className="h-3.5 w-3.5" /> Login Toko
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("register");
                setErr("");
                setOwnerPinInput("");
              }}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-2.5 transition-all ${
                mode === "register"
                  ? "bg-white text-blue-700 shadow-sm"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <UserPlus className="h-3.5 w-3.5" /> Aktivasi Baru
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
            {mode === "login" && (
              <div className="space-y-2.5">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Masuk Sebagai
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setLoginRole("kasir");
                        setOwnerPinInput("");
                        setErr("");
                      }}
                      className={`h-10 rounded-xl border text-xs font-extrabold transition-all ${
                        loginRole === "kasir"
                          ? "border-blue-600 bg-blue-600 text-white shadow-sm"
                          : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                      }`}
                    >
                      Kasir (Karyawan)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setLoginRole("owner");
                        setErr("");
                      }}
                      className={`h-10 rounded-xl border text-xs font-extrabold transition-all ${
                        loginRole === "owner"
                          ? "border-slate-900 bg-slate-900 text-white shadow-sm"
                          : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                      }`}
                    >
                      Owner / Pemilik
                    </button>
                  </div>
                </div>

                {loginRole === "owner" && (
                  <div className="space-y-1 rounded-2xl border border-blue-200 bg-blue-50/70 p-3">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-blue-950">
                      PIN Keamanan Owner (4–6 Angka)
                    </label>
                    <div className="relative">
                      <ShieldCheck className="absolute left-3 top-3.5 h-4 w-4 text-blue-600" />
                      <Input
                        type="password"
                        inputMode="numeric"
                        maxLength={6}
                        placeholder="Masukkan PIN Owner"
                        value={ownerPinInput}
                        onChange={(e) => setOwnerPinInput(e.target.value.replace(/\D/g, ""))}
                        className="h-11 bg-white pl-9 font-mono-code text-sm font-extrabold tracking-widest"
                        required
                      />
                    </div>
                  </div>
                )}
              </div>
            )}
            {mode === "register" && (
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Kode Product Key
                  </label>
                  <div className="relative">
                    <KeyRound className="absolute left-3 top-3.5 h-4 w-4 text-slate-400" />
                    <Input
                      placeholder="RVSN-2026-XXXX"
                      value={productKey}
                      onChange={(e) => setProductKey(e.target.value.toUpperCase())}
                      className="h-11 pl-9 font-mono-code text-sm font-extrabold uppercase"
                      required
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Jenis Usaha
                  </label>
                  <div className="relative">
                    <Briefcase className="absolute left-3 top-3.5 h-4 w-4 text-slate-400" />
                    <select
                      value={jenisUsaha}
                      onChange={(e) => setJenisUsaha(e.target.value)}
                      className="h-11 w-full rounded-xl border border-input bg-white pl-9 pr-3 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600"
                    >
                      {Object.entries(BUSINESS_PRESETS).map(([key, val]) => (
                        <option key={key} value={key}>
                          {val.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Nama Toko / Usaha
                  </label>
                  <Input
                    placeholder="Contoh: Toko Berkah Jaya"
                    value={namaToko}
                    onChange={(e) => setNamaToko(e.target.value)}
                    className="h-11 text-sm font-semibold"
                    required
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Buat PIN Owner (4–6 Angka)
                  </label>
                  <div className="relative">
                    <ShieldCheck className="absolute left-3 top-3.5 h-4 w-4 text-blue-600" />
                    <Input
                      type="password"
                      inputMode="numeric"
                      maxLength={6}
                      placeholder="Contoh: 123456"
                      value={ownerPinInput}
                      onChange={(e) => setOwnerPinInput(e.target.value.replace(/\D/g, ""))}
                      className="h-11 pl-9 font-mono-code text-sm font-extrabold tracking-widest"
                      required
                    />
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Username Toko
                </label>
                <Input
                  placeholder="contoh: tokoberkah"
                  value={username}
                  onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/\s/g, ""))}
                  className="h-11 font-mono-code text-sm font-bold"
                  autoComplete="username"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Password
                </label>
                <div className="relative">
                  <Input
                    type={showPass ? "text" : "password"}
                    placeholder="Kata sandi akun"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="h-11 pr-10 text-sm"
                    autoComplete={mode === "login" ? "current-password" : "new-password"}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    className="absolute right-3 top-3 text-slate-400 hover:text-slate-600"
                    tabIndex={-1}
                  >
                    {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            </div>

            {err && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
                {err}
              </div>
            )}

            <Button
              type="submit"
              disabled={loading}
              className="btn-press h-12 w-full rounded-xl bg-blue-600 text-sm font-extrabold text-white shadow-md shadow-blue-600/20 hover:bg-blue-700"
            >
              {loading ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : mode === "login" ? (
                <LogIn className="mr-2 h-4 w-4" />
              ) : (
                <UserPlus className="mr-2 h-4 w-4" />
              )}
              {loading
                ? "Memproses..."
                : mode === "login"
                ? loginRole === "owner"
                  ? "Masuk sebagai Owner"
                  : "Masuk sebagai Kasir"
                : "Daftarkan Toko & Masuk"}
            </Button>
          </form>

          <div className="mt-6 space-y-3 border-t border-slate-100 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50 px-3 py-2">
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600">
                <Smartphone className="h-3.5 w-3.5 text-slate-400" />
                <span>ID Perangkat:</span>
              </div>
              <button
                type="button"
                onClick={copyDevice}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-mono-code text-[11px] font-bold text-slate-800 hover:bg-slate-100"
              >
                {deviceId}
                {copied ? (
                  <Check className="h-3 w-3 text-emerald-600" />
                ) : (
                  <Copy className="h-3 w-3 text-slate-400" />
                )}
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <a
                href={LINK_DOWNLOAD_ANDROID}
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5 text-blue-600" /> Android (.APK)
              </a>
              <a
                href={LINK_DOWNLOAD_WINDOWS}
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5 text-slate-700" /> Windows (.EXE)
              </a>
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#25D366] px-3 text-xs font-extrabold text-white shadow-xs transition-colors hover:bg-[#1fb857]"
              >
                <MessageCircle className="h-4 w-4" /> Beli Lisensi
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
