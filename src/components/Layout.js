import { useEffect, useState } from "react";
import { NavLink } from "react-router-dom";
import { ScanBarcode, Package, BookOpen, Wallet, Settings, FlaskConical, RefreshCw } from "lucide-react";
import { useData } from "../context/DataContext";
import { getSavedLicense } from "../lib/license";
import { isCashierMode } from "../lib/ownerLock";
import SettingsDialog from "./SettingsDialog";

const NAV_BASE = [
  { to: "/", label: "Kasir", icon: ScanBarcode, id: "kasir" },
  { to: "/produk", label: "Produk", icon: Package, id: "produk" },
  { to: "/kasbon", label: "Kasbon & Laporan", short: "Kasbon", icon: BookOpen, id: "kasbon" },
];

const NAV_OWNER = { to: "/keuangan", label: "Keuangan Owner", short: "Keuangan", icon: Wallet, id: "keuangan" };

const linkCls = ({ isActive }) =>
  `flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold transition-colors ${isActive ? "bg-emerald-600 text-white shadow-sm" : "text-slate-600 hover:bg-emerald-50 hover:text-emerald-800"}`;

const ModeBadge = ({ demo, username }) => {
  const { pending } = useData();
  return (
    <span className="flex flex-wrap items-center gap-1">
      {username && (
        <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-700">
          @{username}
        </span>
      )}
      <span data-testid="mode-badge" className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${demo ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800"}`}>
        {demo ? <FlaskConical className="h-3 w-3" /> : <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />}
        {demo ? "Demo" : "Cloud"}
      </span>
      {pending > 0 && (
        <span data-testid="sync-indicator" className="inline-flex items-center gap-1 rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-bold text-blue-800">
          <RefreshCw className="h-3 w-3 animate-spin" /> {pending}
        </span>
      )}
    </span>
  );
};
export default function Layout({ children }) {
  const { settings, refresh, loading } = useData();
  const [open, setOpen] = useState(false);
  const [locked, setLocked] = useState(() => isCashierMode());
  const acc = getSavedLicense();
  const activeUsername = settings.username || acc?.username || "";

  useEffect(() => {
    const syncLock = () => setLocked(isCashierMode());
    window.addEventListener("kasir_owner_lock_changed", syncLock);
    return () => window.removeEventListener("kasir_owner_lock_changed", syncLock);
  }, []);

  const navItems = locked ? NAV_BASE : [...NAV_BASE, NAV_OWNER];

  return (
    <div className="min-h-screen lg:flex">
      <aside className="vice-dark-panel hidden lg:flex lg:w-60 lg:flex-col lg:fixed lg:inset-y-0 border-r px-4 py-6">
        <div className="flex items-center gap-2.5 px-2">
          <img
            src="/icon-kasir.png"
            alt="Logo Kasirnya Cila"
            className="h-10 w-10 shrink-0 rounded-xl object-cover shadow-sm ring-1 ring-pink-200"
          />
          <div className="min-w-0">
            <p data-testid="sidebar-store-name" className="truncate font-extrabold leading-tight">{settings.namaToko}</p>
            <ModeBadge demo={Boolean(settings.demo)} username={activeUsername} />
          </div>
        </div>
        <nav className="mt-8 space-y-1">
          {navItems.map((n) => (
            <NavLink key={n.to} to={n.to} end className={linkCls} data-testid={`sidebar-nav-${n.id}`}>
              <n.icon className="h-5 w-5" /> {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto space-y-1">
          <button data-testid="sidebar-refresh-button" onClick={() => refresh()} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-100">
            <RefreshCw className={`h-5 w-5 ${loading ? "animate-spin" : ""}`} /> Muat Ulang Data
          </button>
          <button data-testid="sidebar-settings-button" onClick={() => setOpen(true)} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-100">
            <Settings className="h-5 w-5" /> Pengaturan
          </button>
        </div>
      </aside>

      <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between border-b bg-white/90 px-4 py-3 backdrop-blur-md">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src="/icon-kasir.png"
            alt="Logo Kasirnya Cila"
            className="h-9 w-9 shrink-0 rounded-xl object-cover shadow-sm ring-1 ring-pink-200"
          />
          <div className="min-w-0">
            <p data-testid="header-store-name" className="truncate text-sm font-extrabold leading-tight">{settings.namaToko}</p>
            <ModeBadge demo={Boolean(settings.demo)} username={activeUsername} />
          </div>
        </div>
        <div className="flex gap-1">
          <button data-testid="header-refresh-button" onClick={() => refresh()} className="grid h-11 w-11 place-items-center rounded-xl hover:bg-slate-100" aria-label="Muat ulang">
            <RefreshCw className={`h-5 w-5 ${loading ? "animate-spin" : ""}`} />
          </button>
          <button data-testid="header-settings-button" onClick={() => setOpen(true)} className="grid h-11 w-11 place-items-center rounded-xl hover:bg-slate-100" aria-label="Pengaturan">
            <Settings className="h-5 w-5" />
          </button>
        </div>
      </header>

      <main className="flex-1 lg:ml-60 pb-24 lg:pb-0">
        {children}
      </main>

      <nav className={`lg:hidden fixed bottom-0 inset-x-0 z-40 grid ${locked ? "grid-cols-3" : "grid-cols-4"} border-t bg-white pb-[env(safe-area-inset-bottom)]`}>
        {navItems.map((n) => (
          <NavLink key={n.to} to={n.to} end data-testid={`bottom-nav-${n.id}`}
            className={({ isActive }) => `flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-bold transition-colors ${isActive ? "text-emerald-700" : "text-slate-500"}`}>
            <n.icon className="h-5 w-5" /> {n.short || n.label}
          </NavLink>
        ))}
      </nav>

      <SettingsDialog open={open} onOpenChange={setOpen} />
    </div>
  );
}
