import { useEffect, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import {
  ScanBarcode,
  Package,
  BookOpen,
  Wallet,
  Settings,
  RefreshCw,
  ShieldCheck,
  Lock,
  WifiOff,
  CloudUpload,
  Award,
  PlusCircle,
} from "lucide-react";
import { useData } from "../context/DataContext";
import { getSavedLicense } from "../lib/license";
import { isCashierMode } from "../lib/ownerLock";
import SettingsDialog from "./SettingsDialog";
import ModeSwitch from "./ModeSwitch";

const WHATSAPP_ADMIN = "6282283416753";

const NAV_BASE = [
  { to: "/", label: "Kasir POS", short: "Kasir", icon: ScanBarcode, id: "kasir" },
  { to: "/produk", label: "Stok & Produk", short: "Produk", icon: Package, id: "produk" },
  { to: "/kasbon", label: "Kasbon & Laporan", short: "Kasbon", icon: BookOpen, id: "kasbon" },
];

const NAV_OWNER = {
  to: "/keuangan",
  label: "Keuangan Owner",
  short: "Keuangan",
  icon: Wallet,
  id: "keuangan",
};

const sidebarLinkCls = ({ isActive }) =>
  `group flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-semibold transition-all duration-150 ${
    isActive
      ? "bg-blue-600 text-white shadow-md shadow-blue-600/25"
      : "text-slate-300 hover:bg-slate-800/80 hover:text-white"
  }`;
const ModeBadge = ({ username, dark = false }) => {
  const { pending, online, flushOutbox } = useData();
  const isOnline = online !== false;

  return (
    <div className="mt-1 flex flex-wrap items-center gap-1.5">
      {username && (
        <span
          className={`rounded-md px-1.5 py-0.5 font-mono-code text-[10px] font-semibold ${
            dark ? "bg-slate-800 text-slate-300" : "bg-slate-100 text-slate-600"
          }`}
        >
          @{username}
        </span>
      )}

      <span
        data-testid="mode-badge"
        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
          isOnline
            ? dark
              ? "bg-emerald-500/20 text-emerald-400 ring-1 ring-inset ring-emerald-500/30"
              : "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200"
            : dark
            ? "bg-amber-500/20 text-amber-300 ring-1 ring-inset ring-amber-500/40"
            : "bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-300"
        }`}
      >
        {isOnline ? (
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
        ) : (
          <WifiOff className="h-3 w-3 text-amber-500" />
        )}
        {isOnline ? "Online" : "Offline"}
      </span>

      {pending > 0 && (
        <button
          type="button"
          onClick={() => flushOutbox && flushOutbox()}
          title="Klik untuk kirim antrean transaksi offline ke Cloud"
          data-testid="sync-indicator"
          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold transition-colors ${
            isOnline
              ? "bg-blue-500/20 text-blue-400 hover:bg-blue-500/30"
              : "bg-amber-500 text-slate-950"
          }`}
        >
          {isOnline ? (
            <RefreshCw className="h-2.5 w-2.5 animate-spin" />
          ) : (
            <CloudUpload className="h-2.5 w-2.5" />
          )}
          {pending} Antrean
        </button>
      )}
    </div>
  );
};
export default function Layout({ children }) {
  const { settings, refresh, loading, online, pending, flushOutbox } = useData();
  const [open, setOpen] = useState(false);
  const diKasir = useLocation().pathname === "/";
  const [locked, setLocked] = useState(() => isCashierMode());
  const acc = getSavedLicense();
  const activeUsername = settings.username || acc?.username || "";
  const isOnline = online !== false;
  const storeLogo = settings.logoToko || "/icon-kasir.png";

  const maxDev = acc?.maxDevices || 2;
  const usedDev = acc?.usedDevices || 1;
  const platformLabel =
    acc?.allowedPlatform === "ANDROID"
      ? "Android Only"
      : acc?.allowedPlatform === "WINDOWS"
      ? "Windows Only"
      : "All-Platform";

  const upgradeWaHref = `${["https://", "wa.me/"].join("")}${WHATSAPP_ADMIN}?text=${encodeURIComponent(
    `Halo Admin KasirKu Pro, saya ingin tambah kuota device / upgrade lisensi permanen untuk akun toko @${activeUsername} (saat ini ${usedDev}/${maxDev} device - ${platformLabel}).`
  )}`;

  useEffect(() => {
    const syncLock = () => setLocked(isCashierMode());
    window.addEventListener("kasir_owner_lock_changed", syncLock);
    return () => window.removeEventListener("kasir_owner_lock_changed", syncLock);
  }, []);

  const navItems = locked ? NAV_BASE : [...NAV_BASE, NAV_OWNER];

  return (
    <div className="min-h-screen bg-slate-50 lg:flex">
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-slate-900 text-white border-r border-slate-800 px-4 py-5">
        <div className="rounded-2xl bg-slate-800/60 p-3.5 border border-slate-700/60">
          <div className="flex items-center gap-3">
            <img
              src={storeLogo}
              alt={settings.namaToko || "Logo Toko"}
              className="h-11 w-11 shrink-0 rounded-xl object-cover bg-white p-0.5 shadow-sm"
            />
            <div className="min-w-0 flex-1">
              <p
                data-testid="sidebar-store-name"
                className="truncate text-sm font-extrabold text-white leading-snug"
              >
                {settings.namaToko}
              </p>
              <ModeBadge username={activeUsername} dark />
            </div>
          </div>
        </div>

        <div className="mt-6 px-2">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Menu Utama
          </p>
        </div>

        <nav className="mt-2 space-y-1.5">
          {navItems.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end
              className={sidebarLinkCls}
              data-testid={`sidebar-nav-${n.id}`}
            >
              <n.icon className="h-5 w-5 shrink-0" />
              <span>{n.label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto space-y-1.5 pt-4 border-t border-slate-800">
          {!acc?.demo && (
            <div className="mb-2 rounded-xl border border-blue-500/20 bg-blue-950/50 p-2.5 text-[11px]">
              <div className="flex items-center justify-between font-extrabold text-blue-300">
                <span className="inline-flex items-center gap-1">
                  <Award className="h-3.5 w-3.5 text-amber-400" /> Lisensi Permanen
                </span>
                <span className="rounded bg-blue-500/20 px-1.5 py-0.5 font-mono-code text-[10px] text-white">
                  {usedDev}/{maxDev} Dev
                </span>
              </div>
              <div className="mt-1.5 flex items-center justify-between text-[10px] text-slate-300">
                <span>Paket: <b>{platformLabel}</b></span>
                <a
                  href={upgradeWaHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-0.5 font-extrabold text-emerald-400 hover:underline"
                >
                  <PlusCircle className="h-3 w-3" /> Upgrade
                </a>
              </div>
            </div>
          )}

          <div className="mb-2 flex items-center gap-2 rounded-xl bg-slate-800/40 px-3 py-2 text-xs text-slate-400">
            {locked ? (
              <>
                <Lock className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                <span>Mode Kasir (Terbatas)</span>
              </>
            ) : (
              <>
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                <span>Akses Penuh Owner</span>
              </>
            )}
          </div>

          {diKasir && !acc?.demo && <ModeSwitch className="mb-1 w-full bg-blue-600 text-white hover:bg-blue-700" />}

          <button
            data-testid="sidebar-refresh-button"
            onClick={() => {
              if (pending > 0 && flushOutbox) flushOutbox();
              refresh();
            }}
            className="btn-press flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin text-blue-400" : ""}`} />
            <span>{pending > 0 ? `Sinkronkan (${pending})` : "Sinkronisasi Data"}</span>
          </button>

          <button
            data-testid="sidebar-settings-button"
            onClick={() => setOpen(true)}
            className="btn-press flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            <Settings className="h-4 w-4" />
            <span>Pengaturan Toko</span>
          </button>
        </div>
      </aside>

      <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between border-b border-slate-200/80 bg-white/90 px-4 py-2.5 backdrop-blur-md">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src={storeLogo}
            alt={settings.namaToko || "Logo Toko"}
            className="h-9 w-9 shrink-0 rounded-xl object-cover shadow-sm ring-1 ring-slate-200 bg-white"
          />
          <div className="min-w-0">
            <p
              data-testid="header-store-name"
              className="truncate text-sm font-extrabold text-slate-900 leading-tight"
            >
              {settings.namaToko}
            </p>
            <ModeBadge username={activeUsername} />
          </div>
        </div>
        <div className="flex items-center gap-1">
          {diKasir && !acc?.demo && <ModeSwitch className="border border-slate-200 text-slate-700" />}
          <button
            data-testid="header-refresh-button"
            onClick={() => {
              if (pending > 0 && flushOutbox) flushOutbox();
              refresh();
            }}
            className="btn-press grid h-10 w-10 place-items-center rounded-xl text-slate-600 hover:bg-slate-100"
            aria-label="Sinkronisasi data"
          >
            <RefreshCw className={`h-5 w-5 ${loading ? "animate-spin text-blue-600" : ""}`} />
          </button>
          <button
            data-testid="header-settings-button"
            onClick={() => setOpen(true)}
            className="btn-press grid h-10 w-10 place-items-center rounded-xl text-slate-600 hover:bg-slate-100"
            aria-label="Pengaturan"
          >
            <Settings className="h-5 w-5" />
          </button>
        </div>
      </header>

      <main className="flex-1 lg:ml-64 pb-24 lg:pb-6">
        {!isOnline && (
          <div className="bg-amber-500 px-4 py-2 text-center text-xs font-extrabold text-slate-950 shadow-2xs">
            <span className="inline-flex items-center gap-1.5">
              <WifiOff className="h-3.5 w-3.5" />
              Mode Offline — Transaksi tetap disimpan di perangkat &amp; otomatis terkirim saat internet nyala.
            </span>
          </div>
        )}
        {children}
      </main>

      <nav
        className={`lg:hidden fixed bottom-0 inset-x-0 z-40 grid ${
          locked ? "grid-cols-3" : "grid-cols-4"
        } border-t border-slate-200/90 bg-white/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_16px_rgba(15,23,42,0.04)]`}
      >
        {navItems.map((n) => (
          <NavLink
            key={n.to}
            to={n.to}
            end
            data-testid={`bottom-nav-${n.id}`}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-1 py-2 text-[11px] font-bold transition-colors ${
                isActive ? "text-blue-600" : "text-slate-500 hover:text-slate-800"
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className={`flex h-7 w-12 items-center justify-center rounded-full transition-colors ${
                    isActive ? "bg-blue-50 text-blue-600" : "bg-transparent"
                  }`}
                >
                  <n.icon className="h-5 w-5" />
                </span>
                <span>{n.short || n.label}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <SettingsDialog open={open} onOpenChange={setOpen} />
    </div>
  );
}
