import { useEffect, useState } from "react";
import { Lock, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { useData } from "../context/DataContext";
import { isCashierMode, setCashierMode, isKasirLocked } from "../lib/ownerLock";
import { bukaModeOwner } from "../lib/bukaOwner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "./ui/dialog";
import { Button } from "./ui/button";
import { Input } from "./ui/input";

export default function ModeSwitch({ className = "" }) {
  const { settings, refresh } = useData();
  const [locked, setLocked] = useState(() => isCashierMode());
  const [open, setOpen] = useState(false);
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const sync = () => setLocked(isCashierMode());
    window.addEventListener("kasir_owner_lock_changed", sync);
    return () => window.removeEventListener("kasir_owner_lock_changed", sync);
  }, []);

  if (isKasirLocked()) return null;

  const klik = () => {
    if (locked) return setOpen(true);
    setCashierMode(true);
    toast.success("Mode Kasir aktif.");
  };

  const kirim = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await bukaModeOwner(pin, settings);
      setOpen(false);
      setPin("");
      toast.success("Mode Owner aktif.");
      await refresh();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button type="button" onClick={klik} className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold ${className}`}>
        {locked ? <ShieldCheck className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
        {locked ? "Mode Owner" : "Mode Kasir"}
      </button>
      <Dialog open={open} onOpenChange={(o) => { setOpen(o); setPin(""); }}>
        <DialogContent className="rounded-3xl sm:max-w-xs">
          <DialogHeader>
            <DialogTitle>Masuk Mode Owner</DialogTitle>
            <DialogDescription>Masukkan PIN Owner.</DialogDescription>
          </DialogHeader>
          <form onSubmit={kirim} className="space-y-3">
            <Input type="password" inputMode="numeric" maxLength={6} autoFocus value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} />
            <Button type="submit" className="w-full" disabled={busy}>{busy ? "Memeriksa..." : "Buka"}</Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
