import { useState } from "react";
import { toast } from "sonner";
import { useData } from "../context/DataContext";
import { postAction, errMsg } from "../lib/api";
import { Input } from "./ui/input";
import { Button } from "./ui/button";

export default function PasswordKasir() {
  const { settings } = useData();
  const [pass, setPass] = useState("");
  const [busy, setBusy] = useState(false);

  const kirim = async (nilai) => {
    if (nilai && nilai.length < 6) return toast.error("Password kasir minimal 6 karakter.");
    if (!nilai && !window.confirm("Hapus password kasir?")) return;
    setBusy(true);
    try {
      const res = await postAction(settings, "saveCashierPassword", { newPassword: nilai });
      if (res?.status !== "success") throw new Error(res?.message || "Gagal menyimpan.");
      setPass("");
      toast.success(nilai ? "Password kasir tersimpan." : "Password kasir dihapus.");
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-2.5 rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
      <p className="text-sm font-extrabold text-slate-900">Atur Password Kasir</p>
      <p className="text-xs text-slate-600">Untuk karyawan: username toko yang sama, password berbeda. Akses Owner tidak terbuka dengan password ini.</p>
      <Input type="password" autoComplete="new-password" placeholder="Password kasir baru (min. 6)" value={pass} onChange={(e) => setPass(e.target.value)} className="h-10 bg-white text-sm" />
      <div className="flex gap-2">
        <Button type="button" className="h-10 flex-1 text-xs font-extrabold" disabled={busy || !pass.trim()} onClick={() => kirim(pass.trim())}>Simpan</Button>
        <Button type="button" variant="outline" className="h-10 text-xs font-extrabold" disabled={busy} onClick={() => kirim("")}>Hapus</Button>
      </div>
    </div>
  );
}
