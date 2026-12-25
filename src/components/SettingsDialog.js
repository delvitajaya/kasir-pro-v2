import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  CheckCircle2,
  ChevronDown,
  Database,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  RefreshCw,
  Save,
  ShieldCheck,
  Sparkles,
  Store,
  Unlock,
  UserCog,
  WifiOff,
} from "lucide-react";
import StoreDatabaseModal from "./StoreDatabaseModal";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "./ui/dialog";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Textarea } from "./ui/textarea";
import { Button } from "./ui/button";
import { useData } from "../context/DataContext";
import { clearSavedLicense, getSavedLicense } from "../lib/license";
import { bukaModeOwner } from "../lib/bukaOwner";
import PasswordKasir from "./PasswordKasir";
import { isKasirLocked, getOwnerPin, isCashierMode, setCashierMode, setOwnerPin } from "../lib/ownerLock";
import { applyBusinessPreset, BUSINESS_PRESETS } from "../lib/categories";
import { postAction, errMsg } from "../lib/api";
import { APP_VERSION, checkForAppUpdate, applyAppUpdate, isInstalledApp } from "../lib/appVersion";
import DownloadQrSection from "./DownloadQrSection";
import LocalBackupSection from "./LocalBackupSection";

const Field = ({ id, label, children }) => (
  <div className="space-y-1.5">
    <Label htmlFor={id} className="text-xs font-bold uppercase tracking-wider text-slate-500">
      {label}
    </Label>
    {children}
  </div>
);

export default function SettingsDialog({ open, onOpenChange }) {
  const [dbOpen, setDbOpen] = useState(false);
  const { settings, setSettings, online = true, pending = 0, flushOutbox, refresh } = useData();
  const [f, setF] = useState(settings);
  const [saving, setSaving] = useState(false);
  const [savingPin, setSavingPin] = useState(false);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [locked, setLocked] = useState(() => isCashierMode());
  const [pinInput, setPinInput] = useState("");
  const [newPin, setNewPin] = useState("");
  const [tab, setTab] = useState("toko");
  const [oldPass, setOldPass] = useState("");
  const [newPass, setNewPass] = useState("");
  const [confirmPass, setConfirmPass] = useState("");
  const [resetPass, setResetPass] = useState("");
  const [resetPin, setResetPin] = useState("");
  const [busyAuth, setBusyAuth] = useState(false);
  const activeAccount = getSavedLicense();

  useEffect(() => {
    if (open) {
      setF(settings);
      setLocked(isCashierMode());
      setNewPin("");
      setPinInput("");
      setOldPass("");
      setNewPass("");
      setConfirmPass("");
      setResetPass("");
      setResetPin("");
    }
  }, [open, settings]);

  const handleManualCheckUpdate = async () => {
    setCheckingUpdate(true);
    try {
      const res = await checkForAppUpdate();
      if (res.status === "offline") {
        toast.warning("Sedang offline — hubungkan internet untuk mengecek pembaruan.");
      } else if (res.status === "available" && isInstalledApp()) {
        const url = /android/i.test(navigator.userAgent) ? res.apkUrl : res.exeUrl;
        toast.info(`Versi v${res.latestVersion} tersedia. Unduh dan pasang versi baru.`);
        if (url) window.open(url, "_blank");
      } else if (res.status === "available") {
        toast.success(`Versi baru v${res.latestVersion} ditemukan! Memperbarui aplikasi...`);
        setTimeout(() => applyAppUpdate(res.latestVersion), 1200);
      } else if (res.status === "uptodate") {
        toast.success(`Aplikasi sudah menggunakan versi terbaru (v${APP_VERSION}).`);
      } else {
        toast.info("Menyegarkan cache aplikasi ke versi terbaru...");
        setTimeout(() => applyAppUpdate(), 1000);
      }
    } finally {
      setCheckingUpdate(false);
    }
  };

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const handleBusinessChange = (e) => {
    const nextBiz = e.target.value;
    const nextSettings = { ...f, jenisUsaha: nextBiz };
    setF(nextSettings);
    setSettings(nextSettings);
    applyBusinessPreset(nextBiz);
    toast.success(`Jenis usaha diubah ke "${BUSINESS_PRESETS[nextBiz]?.label || nextBiz}". Klik Simpan untuk sinkron Cloud.`);
  };

  const handleSavePinOnly = async () => {
    const cleanPin = newPin.trim();
    if (!/^\d{4,6}$/.test(cleanPin) || cleanPin === "0000") {
      toast.error("PIN Owner baru harus 4–6 angka dan bukan 0000.");
      return;
    }
    setSavingPin(true);
    try {
      setOwnerPin(cleanPin);
      const nextSettings = { ...f, ownerPin: cleanPin };
      setSettings(nextSettings);
      await postAction(nextSettings, "saveSettings", { ownerPin: cleanPin });
      setNewPin("");
      toast.success("PIN Owner berhasil disimpan ke Server Cloud!");
    } catch (err) {
      toast.warning(`PIN tersimpan di perangkat ini, namun gagal sinkron: ${errMsg(err)}`);
    } finally {
      setSavingPin(false);
    }
  };

  const handleEnableCashierMode = () => {
    const clean = newPin.trim() || getOwnerPin();
    if (clean.length < 4 || clean === "0000") {
      toast.error("Atur minimal 4 angka PIN Owner (bukan 0000) terlebih dahulu.");
      return;
    }
    setOwnerPin(clean);
    setCashierMode(true);
    setLocked(true);
    toast.success("Mode Kasir aktif! Menu laporan, harga modal & pengaturan dikunci.");
    onOpenChange(false);
  };

  const handleUnlockOwner = async (e) => {
    e.preventDefault();
    try {
      await bukaModeOwner(pinInput, settings);
      setLocked(false);
      setPinInput("");
      toast.success("Mode Owner terbuka kembali!");
      await refresh();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (newPass.trim().length < 6) return toast.error("Password baru minimal 6 karakter.");
    if (newPass !== confirmPass) return toast.error("Konfirmasi password baru tidak sama.");
    setBusyAuth(true);
    try {
      const res = await postAction(settings, "changePassword", {
        oldPassword: oldPass.trim(),
        newPassword: newPass.trim(),
      });
      if (res?.status !== "success") throw new Error(res?.message || "Gagal mengganti password.");
      toast.success("Password akun toko berhasil diganti!");
      setOldPass("");
      setNewPass("");
      setConfirmPass("");
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusyAuth(false);
    }
  };

  const handleResetOwnerPin = async (e) => {
    e.preventDefault();
    const cleanPin = resetPin.trim();
    if (!/^\d{4,6}$/.test(cleanPin) || cleanPin === "0000") {
      return toast.error("PIN baru harus 4–6 angka dan bukan 0000.");
    }
    setBusyAuth(true);
    try {
      const res = await postAction(settings, "resetOwnerPin", {
        password: resetPass.trim(),
        newPin: cleanPin,
      });
      if (res?.status !== "success") throw new Error(res?.message || "Gagal mereset PIN.");
      setOwnerPin(cleanPin);
      setCashierMode(false);
      setLocked(false);
      setResetPass("");
      setResetPin("");
      toast.success("PIN Owner berhasil direset & Mode Owner terbuka!");
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusyAuth(false);
    }
  };

  const logoutAccount = () => {
    if (!window.confirm("Yakin ingin keluar dari akun toko? Anda perlu memasukkan Product Key lagi untuk masuk.")) {
      return;
    }
    clearSavedLicense();
    setSettings({ ...f, spreadsheetId: "", googleEmail: "" });
    toast.success("Berhasil keluar dari akun toko");
    window.location.reload();
  };

  const handleLogoFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 180;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        const compressed = canvas.toDataURL("image/webp", 0.8);
        setF((prev) => ({ ...prev, logoToko: compressed }));
        toast.success("Logo toko dimuat! Klik Simpan Pengaturan Toko.");
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  };

  const handleQrisFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 420;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        const compressed = canvas.toDataURL("image/webp", 0.82);
        setF((prev) => ({ ...prev, qrisImage: compressed }));
        toast.success("Gambar QRIS dimuat! Klik Simpan QRIS.");
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  };

  const save = async () => {
    const nextSettings = { ...f };
    delete nextSettings.demo;
    setSettings(nextSettings);

    setSaving(true);
    try {
      await postAction(nextSettings, "saveSettings", {
        namaToko: nextSettings.namaToko,
        alamatToko: nextSettings.alamatToko,
        pesanPenutup: nextSettings.pesanPenutup,
        jenisUsaha: nextSettings.jenisUsaha || "otomotif",
        logoToko: nextSettings.logoToko || "",
        qrisImage: nextSettings.qrisImage || "",
      });
      toast.success(
        tab === "bayar"
          ? "Kode QRIS tersimpan ke Server Cloud"
          : "Pengaturan & Logo toko tersimpan ke Server Cloud"
      );
      onOpenChange(false);
    } catch (e) {
      toast.warning(`Tersimpan di perangkat ini, namun gagal sinkron: ${errMsg(e)}`);
      onOpenChange(false);
    } finally {
      setSaving(false);
    }
  };

  const UpdateCard = (
    <div className="flex items-center justify-between gap-2.5 rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-xs">
      <div className="flex min-w-0 items-center gap-2.5">
        <div className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-blue-100 text-blue-700">
          <Sparkles className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <p className="font-extrabold text-slate-900">KasirKu Pro v{APP_VERSION}</p>
          <p className="truncate text-[11px] text-slate-500">Auto-update aktif saat terhubung internet</p>
        </div>
      </div>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={checkingUpdate}
        onClick={handleManualCheckUpdate}
        data-testid="check-update-button"
        className="btn-press h-8 shrink-0 rounded-xl border-blue-200 bg-white px-3 text-xs font-extrabold text-blue-700 hover:bg-blue-50"
      >
        <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${checkingUpdate ? "animate-spin" : ""}`} />
        {checkingUpdate ? "Mengecek..." : "Cek Pembaruan"}
      </Button>
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        data-testid="settings-dialog"
        className="max-h-[92vh] overflow-y-auto rounded-3xl sm:max-w-lg"
      >
        <DialogHeader>
          <DialogTitle className="text-xl font-extrabold text-slate-900">
            {locked ? "Mode Kasir Aktif" : "Pengaturan Toko & Keamanan"}
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-500">
            {locked
              ? "Akses pengaturan toko, harga modal, dan laporan keuangan dikunci oleh Owner."
              : "Kelola profil toko, pembayaran QRIS, keamanan akun, dan data aplikasi."}
          </DialogDescription>
        </DialogHeader>

        {activeAccount && (
          <div className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 font-extrabold text-slate-900">
                <Store className="h-3.5 w-3.5 shrink-0 text-blue-600" />
                <span className="truncate">{f.namaToko || activeAccount.namaToko || "Toko Anda"}</span>
              </p>
              <p className="mt-0.5 truncate font-mono-code text-[11px] font-semibold text-slate-500">
                @{activeAccount.username}
                {locked ? " · Mode Kasir" : activeAccount.productKey ? ` · ${activeAccount.productKey}` : ""}
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={logoutAccount}
              className="h-8 shrink-0 rounded-xl border-rose-200 bg-white text-xs font-bold text-rose-600 hover:bg-rose-50"
            >
              <LogOut className="mr-1.5 h-3.5 w-3.5" /> Logout
            </Button>
          </div>
        )}

        {locked ? (
          <div className="space-y-4">
            {!isKasirLocked() && (
              <form
                onSubmit={handleUnlockOwner}
                className="space-y-3 rounded-2xl border border-amber-200 bg-amber-50/80 p-4"
              >
                <div className="flex items-center gap-2 text-sm font-extrabold text-amber-950">
                  <Lock className="h-4 w-4 text-amber-600" />
                  <span>Buka Kunci Mode Owner</span>
                </div>
                <p className="text-xs text-amber-900">
                  Masukkan PIN Owner untuk membuka laporan keuangan, harga modal, dan pengaturan toko.
                </p>
                <div className="flex gap-2">
                  <Input
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="Masukkan PIN Owner..."
                    value={pinInput}
                    onChange={(e) => setPinInput(e.target.value)}
                    className="h-11 bg-white font-mono-code text-base font-bold tracking-widest"
                    autoFocus
                  />
                  <Button
                    type="submit"
                    className="btn-press h-11 shrink-0 rounded-xl bg-slate-900 px-4 font-bold text-white hover:bg-slate-800"
                  >
                    <Unlock className="mr-1.5 h-4 w-4" /> Buka
                  </Button>
                </div>
              </form>
            )}

            <details className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
              <summary className="cursor-pointer font-extrabold text-slate-800">
                Lupa PIN Owner? Reset pakai Password Akun
              </summary>
              <form onSubmit={handleResetOwnerPin} className="mt-3 space-y-2">
                <Input
                  type="password"
                  placeholder="Password akun toko"
                  value={resetPass}
                  onChange={(e) => setResetPass(e.target.value)}
                  className="h-10 bg-white text-sm"
                  required
                />
                <Input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="PIN Owner baru (4–6 angka, bukan 0000)"
                  value={resetPin}
                  onChange={(e) => setResetPin(e.target.value.replace(/\D/g, ""))}
                  className="h-10 bg-white font-mono-code text-sm font-bold tracking-widest"
                  required
                />
                <Button
                  type="submit"
                  disabled={busyAuth}
                  className="h-10 w-full rounded-xl bg-blue-600 text-xs font-extrabold text-white hover:bg-blue-700"
                >
                  {busyAuth ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : null}
                  Reset PIN &amp; Buka Owner
                </Button>
              </form>
            </details>

            {UpdateCard}
            <DownloadQrSection compact />

            <details
              className="rounded-2xl border border-blue-200 bg-blue-50/60 p-3.5 text-xs text-slate-700"
              open
            >
              <summary className="cursor-pointer font-extrabold text-blue-900">
                Panduan Singkat Kasir &amp; Shortcut (Klik untuk Baca)
              </summary>
              <ol className="mt-2.5 list-decimal space-y-1.5 pl-4 text-[11px] leading-relaxed text-slate-700">
                <li>
                  <b>Scan Barcode:</b> Klik tombol <b>Scan</b> (kamera HP otomatis Zoom 2.0x &amp; bisa scan banyak barang sekaligus) atau tembak langsung memakai alat scanner USB/Bluetooth di halaman Kasir.
                </li>
                <li>
                  <b>Cetak Struk &amp; Nota:</b> Setelah pembayaran selesai, klik <b>Cetak Thermal</b>, <b>Unduh PDF</b>, <b>Print Biasa</b>, atau <b>Kirim WA</b>.
                </li>
                <li>
                  <b>Shortcut Keyboard PC/Windows:</b> <code>F2</code> Cari/Barcode · <code>Enter</code> Lanjut Bayar · <code>F7</code> Uang Pas · <code>F9</code> Buka Laci Kasir.
                </li>
                <li>
                  <b>Mode Offline:</b> Jika internet mati, tetap lanjutkan transaksi—data otomatis tersinkron saat internet kembali aktif.
                </li>
              </ol>
            </details>
          </div>
        ) : (
          <div className="min-w-0 space-y-4">
            <div className="grid grid-cols-4 gap-1 rounded-xl bg-slate-100 p-1 text-xs font-bold">
              {[
                ["toko", "Toko"],
                ["bayar", "Pembayaran"],
                ["aman", "Keamanan"],
                ["aplikasi", "Aplikasi"],
              ].map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setTab(k)}
                  className={`rounded-lg py-2 transition-colors ${
                    tab === k ? "bg-white text-blue-700 shadow-sm" : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* TAB TOKO */}
            <div className={tab === "toko" ? "space-y-4" : "hidden"}>
              <Field id="jenisUsaha" label="Jenis Usaha (Otomatis Atur Kategori & Label Harga)">
                <select
                  id="jenisUsaha"
                  value={f.jenisUsaha || "otomotif"}
                  onChange={handleBusinessChange}
                  className="h-10 w-full rounded-xl border border-input bg-white px-3 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  {Object.entries(BUSINESS_PRESETS).map(([key, val]) => (
                    <option key={key} value={key}>
                      {val.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field id="namaToko" label="Nama Toko">
                <Input
                  id="namaToko"
                  data-testid="settings-store-name-input"
                  value={f.namaToko}
                  onChange={set("namaToko")}
                />
              </Field>
              <Field id="alamatToko" label="Alamat / No HP Toko">
                <Input
                  id="alamatToko"
                  data-testid="settings-store-address-input"
                  value={f.alamatToko}
                  onChange={set("alamatToko")}
                />
              </Field>
              <Field id="pesanPenutup" label="Pesan Penutup Struk">
                <Textarea
                  id="pesanPenutup"
                  rows={2}
                  data-testid="settings-footer-input"
                  value={f.pesanPenutup}
                  onChange={set("pesanPenutup")}
                />
              </Field>

              <div className="space-y-1.5 rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
                <Label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Logo Toko / Usaha (Opsional)
                </Label>
                <div className="flex items-center gap-3 rounded-xl border bg-white p-2">
                  <img
                    src={f.logoToko || "/icon-kasir.png"}
                    alt="Preview Logo Toko"
                    className="h-14 w-14 rounded-xl border object-cover bg-slate-50"
                  />
                  <div className="min-w-0 flex-1 text-xs">
                    <p className="font-bold text-slate-800">
                      {f.logoToko ? "Logo Custom Aktif" : "Logo Bawaan Aplikasi"}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Tampil di pojok kiri atas aplikasi. Klik &quot;Simpan Pengaturan Toko&quot; setelah memilih gambar.
                    </p>
                  </div>
                  {f.logoToko && (
                    <button
                      type="button"
                      onClick={() => setF({ ...f, logoToko: "" })}
                      className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-600 hover:bg-rose-100"
                    >
                      Reset
                    </button>
                  )}
                </div>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleLogoFileChange}
                  className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-blue-600 file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-white hover:file:bg-blue-700"
                />
              </div>
            </div>

            {/* TAB PEMBAYARAN */}
            <div className={tab === "bayar" ? "space-y-4" : "hidden"}>
              <div className="space-y-1.5 rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
                <Label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Kode QRIS Pembayaran Toko (Opsional)
                </Label>
                {f.qrisImage && (
                  <div className="flex items-center gap-3 rounded-xl border bg-white p-2">
                    <img
                      src={f.qrisImage}
                      alt="Preview QRIS"
                      className="h-16 w-16 rounded-lg border object-contain"
                    />
                    <div className="min-w-0 flex-1 text-xs">
                      <p className="font-bold text-emerald-700">QRIS Aktif</p>
                      <p className="text-[11px] text-slate-500">
                        Klik &quot;Simpan QRIS&quot; di bawah untuk menyimpan permanen.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setF({ ...f, qrisImage: "" })}
                      className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-600 hover:bg-rose-100"
                    >
                      Hapus
                    </button>
                  </div>
                )}
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleQrisFileChange}
                  className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-900 file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-white hover:file:bg-slate-800"
                />
              </div>
            </div>

            {/* TAB KEAMANAN (3 baris buka-tutup) */}
            <div className={tab === "aman" ? "space-y-2.5" : "hidden"}>
              {activeAccount && !activeAccount.demo && (
                <>
                  <details className="group rounded-2xl border border-slate-200 bg-slate-50 open:bg-white">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3.5 py-3 text-sm font-extrabold text-slate-900">
                      <span className="flex items-center gap-2">
                        <KeyRound className="h-4 w-4 text-slate-600" />
                        Password Owner
                      </span>
                      <ChevronDown className="h-4 w-4 text-slate-400 transition-transform group-open:rotate-180" />
                    </summary>
                    <form onSubmit={handleChangePassword} className="space-y-2 border-t border-slate-100 p-3.5">
                      <Input
                        type="password"
                        placeholder="Password lama"
                        value={oldPass}
                        onChange={(e) => setOldPass(e.target.value)}
                        className="h-10 bg-white text-sm"
                        required
                      />
                      <Input
                        type="password"
                        placeholder="Password baru (min. 6 karakter)"
                        value={newPass}
                        onChange={(e) => setNewPass(e.target.value)}
                        className="h-10 bg-white text-sm"
                        required
                      />
                      <Input
                        type="password"
                        placeholder="Ulangi password baru"
                        value={confirmPass}
                        onChange={(e) => setConfirmPass(e.target.value)}
                        className="h-10 bg-white text-sm"
                        required
                      />
                      <Button
                        type="submit"
                        disabled={busyAuth}
                        variant="outline"
                        className="h-10 w-full rounded-xl border-slate-300 bg-white text-xs font-extrabold text-slate-900 hover:bg-slate-100"
                      >
                        {busyAuth ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : null}
                        Simpan Password Owner
                      </Button>
                    </form>
                  </details>

                  <details className="group rounded-2xl border border-slate-200 bg-slate-50 open:bg-white">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3.5 py-3 text-sm font-extrabold text-slate-900">
                      <span className="flex items-center gap-2">
                        <UserCog className="h-4 w-4 text-slate-600" />
                        Password Kasir
                      </span>
                      <ChevronDown className="h-4 w-4 text-slate-400 transition-transform group-open:rotate-180" />
                    </summary>
                    <div className="border-t border-slate-100 p-3.5">
                      <PasswordKasir />
                    </div>
                  </details>
                </>
              )}

              <details className="group rounded-2xl border border-blue-200 bg-blue-50/60 open:bg-blue-50/40" open>
                <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3.5 py-3 text-sm font-extrabold text-blue-950">
                  <span className="flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-blue-600" />
                    PIN Owner &amp; Mode Kasir
                  </span>
                  <ChevronDown className="h-4 w-4 text-blue-500 transition-transform group-open:rotate-180" />
                </summary>
                <div className="space-y-2.5 border-t border-blue-100 p-3.5">
                  <p className="text-xs text-slate-600">
                    Atur 4–6 angka PIN untuk mengunci menu laporan, harga modal &amp; pengaturan saat perangkat dipakai kasir.
                  </p>
                  <div className="flex gap-2">
                    <Input
                      type="password"
                      inputMode="numeric"
                      maxLength={6}
                      placeholder="Isi hanya jika ganti PIN"
                      value={newPin}
                      onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ""))}
                      className="h-10 bg-white font-mono-code text-sm font-bold tracking-widest"
                    />
                    <Button
                      type="button"
                      disabled={savingPin}
                      onClick={handleSavePinOnly}
                      className="btn-press h-10 shrink-0 rounded-xl bg-blue-600 px-3.5 text-xs font-extrabold text-white hover:bg-blue-700"
                    >
                      {savingPin ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Save className="mr-1.5 h-3.5 w-3.5" />}
                      Simpan PIN
                    </Button>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleEnableCashierMode}
                    className="btn-press h-10 w-full rounded-xl border-slate-300 bg-white text-xs font-extrabold text-slate-900 hover:bg-slate-100"
                  >
                    <Lock className="mr-1.5 h-3.5 w-3.5" /> Kunci Mode Kasir Sekarang
                  </Button>
                </div>
              </details>
            </div>

            {/* TAB APLIKASI */}
            <div className={tab === "aplikasi" ? "space-y-4" : "hidden"}>
              {UpdateCard}
              <DownloadQrSection compact />
              <div
                className={`flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border px-3.5 py-3 text-xs ${
                  online
                    ? "border-emerald-200 bg-emerald-50/70 text-emerald-900"
                    : "border-amber-200 bg-amber-50/80 text-amber-900"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  {online ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  ) : (
                    <WifiOff className="h-4 w-4 shrink-0 text-amber-600" />
                  )}
                  <div>
                    <p className="font-extrabold">
                      {online
                        ? `Database Cloud Toko Aktif (@${activeAccount?.username || f.username})`
                        : "Mode Offline — Data Tersimpan Lokal"}
                    </p>
                    <p className={`text-[11px] ${online ? "text-emerald-800" : "text-amber-800"}`}>
                      {pending > 0
                        ? `${pending} transaksi menunggu sinkronisasi ke Cloud.`
                        : online
                        ? "Semua perangkat Kasir & Owner tersinkron otomatis."
                        : "Data akan otomatis tersinkron saat internet kembali aktif."}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  {online && pending > 0 && flushOutbox && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => flushOutbox()}
                      className="btn-press h-8 rounded-xl border-emerald-300 bg-white px-2.5 text-xs font-extrabold text-emerald-800 hover:bg-emerald-100"
                    >
                      <RefreshCw className="mr-1 h-3 w-3" /> Sinkronkan
                    </Button>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => setDbOpen(true)}
                    className="btn-press h-8 rounded-xl bg-emerald-700 px-3 text-xs font-extrabold text-white hover:bg-emerald-800"
                  >
                    <Database className="mr-1.5 h-3.5 w-3.5" /> Lihat Database
                  </Button>
                </div>
              </div>

              <LocalBackupSection />

              <details className="rounded-2xl border border-blue-200 bg-blue-50/60 p-3.5 text-xs text-slate-700">
                <summary className="cursor-pointer font-extrabold text-blue-900">
                  Panduan Singkat Cara Pakai &amp; Shortcut (Klik untuk Baca)
                </summary>
                <ol className="mt-2.5 list-decimal space-y-1.5 pl-4 text-[11px] leading-relaxed text-slate-700">
                  <li>
                    <b>Database Cloud Otomatis:</b> Seluruh stok, penjualan &amp; keuangan otomatis tersinkron ke semua perangkat Kasir &amp; Owner toko Anda.
                  </li>
                  <li>
                    <b>Tambah Produk &amp; Kategori:</b> Buka menu <b>Produk</b> &gt; klik <b>+ Tambah Produk</b>. Gunakan tombol <b>Atur Kategori</b> untuk menyesuaikan kategori barang toko Anda.
                  </li>
                  <li>
                    <b>Scan Barcode:</b> Klik tombol <b>Scan</b> (kamera HP otomatis Zoom 2.0x &amp; bisa scan banyak barang sekaligus) atau langsung tembak menggunakan alat scanner USB/Bluetooth di halaman Kasir.
                  </li>
                  <li>
                    <b>Cetak Struk &amp; Nota:</b> Setelah pembayaran selesai, klik <b>Cetak Thermal</b>, <b>Unduh PDF</b>, <b>Print Biasa</b>, atau <b>Kirim WA</b>.
                  </li>
                  <li>
                    <b>Shortcut Keyboard &amp; Laci Kasir (Windows):</b> <code>F2</code> Cari/Barcode · <code>Enter</code> Lanjut Bayar · <code>F7</code> Uang Pas · <code>F9</code> Buka Laci Kasir.
                  </li>
                  <li>
                    <b>Mode Offline:</b> Jika internet mati, tetap lanjutkan transaksi—data otomatis tersinkron saat internet kembali aktif.
                  </li>
                </ol>
              </details>
            </div>

            {/* Tombol Simpan hanya muncul di tab Toko & Pembayaran */}
            {(tab === "toko" || tab === "bayar") && (
              <div className="sticky bottom-0 z-10 mt-3 bg-white py-2">
                <Button
                  data-testid="settings-save-api-button"
                  className="btn-press h-12 w-full rounded-xl bg-blue-600 font-extrabold text-white shadow-sm hover:bg-blue-700"
                  disabled={saving}
                  onClick={save}
                >
                  {saving ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="mr-2 h-4 w-4" />
                  )}
                  {saving
                    ? "Menyimpan..."
                    : tab === "bayar"
                    ? "Simpan QRIS"
                    : "Simpan Pengaturan Toko"}
                </Button>
              </div>
            )}
          </div>
        )}

        <StoreDatabaseModal open={dbOpen} onClose={() => setDbOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}