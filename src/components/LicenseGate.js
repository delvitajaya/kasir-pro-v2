import { useEffect, useState } from "react";
import { KeyRound, Loader2, LogIn, UserPlus, Smartphone, Copy, Check, Briefcase, Download, MessageCircle, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import {
  clearSavedLicense,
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

export default function LicenseGate({ children }) {
  const [account, setAccount] = useState(() => getSavedLicense());
  const [mode, setMode] = useState("login");
  const [loginRole, setLoginRole] = useState("kasir");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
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
    if (!existing || !existing.password || !navigator.onLine) return;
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
        if (msg.includes("dinonaktifkan") || msg.includes("habis") || msg.includes("tidak valid") || msg.includes("maksimal")) {
          clearSavedLicense();
          setAccount(null);
          setErr(msg);
        }
      });
  }, []);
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
          const remote = await fetchAll({ username: saved.username, apiUrl: CENTRAL_SERVER_URL, demo: false });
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
    `Halo Admin Kasirnya Cila, saya ingin membeli Product Key lisensi aplikasi kasir. ID Perangkat saya: ${deviceId}`
  )}`;

  return (
    <div className="flex min-h-screen items-center justify-center bg-[radial-gradient(circle_at_top_right,#831843_0%,#3b0764_45%,#13091f_100%)] px-4 py-8 text-slate-900">
      <div className="w-full max-w-md rounded-3xl border border-pink-900/40 bg-white p-6 shadow-2xl sm:p-8">
        <img
          src="/icon-kasir.png"
          alt="Logo Kasirnya Cila"
          className="mx-auto h-16 w-16 rounded-2xl object-cover shadow-md ring-2 ring-pink-200"
        />
        <h1 className="mt-4 text-center text-2xl font-extrabold tracking-tight text-slate-900">
          {mode === "login" ? "Masuk Akun Toko" : "Registrasi Toko Baru"}
        </h1>
        <p className="mt-1 text-center text-xs text-slate-500">
          1 Username terkunci untuk 1 Toko &amp; 1 Database Cloud Otomatis.
        </p>

        <div className="mt-5 grid grid-cols-2 rounded-xl border bg-slate-100 p-1 text-xs font-bold">
          <button
            type="button"
            onClick={() => { setMode("login"); setErr(""); setOwnerPinInput(""); }}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 transition-all ${
              mode === "login" ? "bg-white text-slate-900 shadow-xs" : "text-slate-500"
            }`}
          >
            <LogIn className="h-3.5 w-3.5" /> Login Toko
          </button>
          <button
            type="button"
            onClick={() => { setMode("register"); setErr(""); setOwnerPinInput(""); }}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 transition-all ${
              mode === "register" ? "bg-white text-emerald-700 shadow-xs" : "text-slate-500"
            }`}
          >
            <UserPlus className="h-3.5 w-3.5" /> Daftar Baru
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
          {mode === "login" && (
            <div className="space-y-2">
              <div className="space-y-1">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Masuk Sebagai
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => { setLoginRole("kasir"); setOwnerPinInput(""); setErr(""); }}
                    className={`h-10 rounded-xl border text-xs font-extrabold transition-all ${
                      loginRole === "kasir"
                        ? "border-emerald-600 bg-emerald-600 text-white"
                        : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    Kasir (Karyawan)
                  </button>
                  <button
                    type="button"
                    onClick={() => { setLoginRole("owner"); setErr(""); }}
                    className={`h-10 rounded-xl border text-xs font-extrabold transition-all ${
                      loginRole === "owner"
                        ? "border-slate-900 bg-slate-900 text-white"
                        : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    Owner / Admin
                  </button>
                </div>
              </div>

              {loginRole === "owner" && (
                <div className="space-y-1 rounded-2xl border border-pink-200 bg-pink-50/70 p-3">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-pink-950">
                    Masukkan PIN Owner (4–6 Angka)
                  </label>
                  <div className="relative">
                    <ShieldCheck className="absolute left-3 top-3.5 h-4 w-4 text-emerald-600" />
                    <Input
                      type="password"
                      inputMode="numeric"
                      maxLength={6}
                      placeholder="PIN Owner saat pendaftaran"
                      value={ownerPinInput}
                      onChange={(e) => setOwnerPinInput(e.target.value.replace(/\D/g, ""))}
                      className="h-11 bg-white pl-9 font-mono text-sm font-extrabold tracking-widest"
                      required
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {mode === "register" && (
            <>
              <div className="space-y-1">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Kode Product Key (Dari Penjual)
                </label>
                <div className="relative">
                  <KeyRound className="absolute left-3 top-3.5 h-4 w-4 text-slate-400" />
                  <Input
                    placeholder="Contoh: RVSN-2026-XXXX"
                    value={productKey}
                    onChange={(e) => setProductKey(e.target.value.toUpperCase())}
                    className="h-11 pl-9 font-mono text-sm font-extrabold uppercase"
                    required
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Jenis Usaha (Otomatis Atur Kategori)
                </label>
                <div className="relative">
                  <Briefcase className="absolute left-3 top-3.5 h-4 w-4 text-slate-400" />
                  <select
                    value={jenisUsaha}
                    onChange={(e) => setJenisUsaha(e.target.value)}
                    className="h-11 w-full rounded-xl border border-input bg-white pl-9 pr-3 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-ring"
                  >
                    {Object.entries(BUSINESS_PRESETS).map(([key, val]) => (
                      <option key={key} value={key}>{val.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Nama Toko / Usaha (Terkunci Permanen)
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
                  Buat PIN Owner (4–6 Angka untuk Login Owner)
                </label>
                <div className="relative">
                  <ShieldCheck className="absolute left-3 top-3.5 h-4 w-4 text-emerald-600" />
                  <Input
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="Contoh: 123456"
                    value={ownerPinInput}
                    onChange={(e) => setOwnerPinInput(e.target.value.replace(/\D/g, ""))}
                    className="h-11 pl-9 font-mono text-sm font-extrabold tracking-widest"
                    required
                  />
                </div>
              </div>
            </>
          )}
          <div className="space-y-1">
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Username (Tanpa Spasi)
            </label>
            <Input
              placeholder="contoh: tokoberkah"
              value={username}
              onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/\s/g, ""))}
              className="h-11 font-mono text-sm font-bold"
              autoComplete="username"
              required
            />
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Password
            </label>
            <Input
              type="password"
              placeholder="Masukkan kata sandi"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="h-11 text-sm"
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              required
            />
          </div>

          {err && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
              {err}
            </div>
          )}

          <Button type="submit" disabled={loading} className="h-12 w-full bg-emerald-600 text-sm font-extrabold text-white hover:bg-emerald-700">
            {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : mode === "login" ? <LogIn className="mr-2 h-4 w-4" /> : <UserPlus className="mr-2 h-4 w-4" />}
            {loading ? "Memproses..." : mode === "login" ? (loginRole === "owner" ? "Masuk sebagai Owner" : "Masuk sebagai Kasir") : "Daftarkan Toko & Masuk"}
          </Button>
        </form>

        <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs text-slate-600">
              <Smartphone className="h-3.5 w-3.5 text-slate-400" />
              <span>ID Perangkat:</span>
            </div>
            <button
              type="button"
              onClick={copyDevice}
              className="inline-flex items-center gap-1 rounded-lg border bg-white px-2 py-0.5 font-mono text-[11px] font-bold text-slate-800 hover:bg-slate-100"
            >
              {deviceId}
              {copied ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3 text-slate-400" />}
            </button>
          </div>
        </div>

        <div className="mt-4 space-y-2 border-t border-slate-200 pt-4">
          <p className="text-center text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Unduh Aplikasi &amp; Layanan Lisensi
          </p>
          <div className="grid grid-cols-2 gap-2">
            <a
              href={LINK_DOWNLOAD_ANDROID}
              target="_blank"
              rel="noopener noreferrer"
              className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-pink-200 bg-pink-50 px-3 text-xs font-extrabold text-pink-900 transition-colors hover:bg-pink-100"
            >
              <Download className="h-3.5 w-3.5" /> Android (.APK)
            </a>
            <a
              href={LINK_DOWNLOAD_WINDOWS}
              target="_blank"
              rel="noopener noreferrer"
              className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-slate-100 px-3 text-xs font-extrabold text-slate-800 transition-colors hover:bg-slate-200"
            >
              <Download className="h-3.5 w-3.5" /> Versi Windows
            </a>
          </div>
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-[#25D366] px-3 text-xs font-extrabold text-white shadow-xs transition-colors hover:bg-[#1fb857]"
          >
            <MessageCircle className="h-4 w-4" /> Beli Kode Lisensi via WhatsApp
          </a>
        </div>
      </div>
    </div>
  );
}
