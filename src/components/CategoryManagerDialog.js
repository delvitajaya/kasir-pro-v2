import { useEffect, useState } from "react";
import { Pencil, Plus, RotateCcw, Trash2, Check, X } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "./ui/dialog";
import { Input } from "./ui/input";
import { Button } from "./ui/button";
import { loadCategories, resetDefaultCategories, saveCategories } from "../lib/categories";

export default function CategoryManagerDialog({ open, onOpenChange, produk = [], onChanged }) {
  const [cats, setCats] = useState([]);
  const [newName, setNewName] = useState("");
  const [editIdx, setEditIdx] = useState(-1);
  const [editVal, setEditVal] = useState("");

  useEffect(() => {
    if (open) {
      setCats(loadCategories(produk));
      setEditIdx(-1);
      setNewName("");
    }
  }, [open, produk]);

  const handleAdd = (e) => {
    e.preventDefault();
    const clean = newName.trim();
    if (!clean) return;
    if (cats.some((c) => c.toLowerCase() === clean.toLowerCase())) {
      toast.error("Kategori tersebut sudah ada");
      return;
    }
    const withoutLainnya = cats.filter((c) => c !== "Lainnya");
    const next = saveCategories([...withoutLainnya, clean, "Lainnya"]);
    setCats(next);
    setNewName("");
    onChanged?.(next);
    toast.success(`Kategori "${clean}" ditambahkan`);
  };

  const startEdit = (idx, currentName) => {
    setEditIdx(idx);
    setEditVal(currentName);
  };

  const saveEdit = (idx) => {
    const clean = editVal.trim();
    if (!clean) return;
    const updated = cats.map((c, i) => (i === idx ? clean : c));
    const next = saveCategories(updated);
    setCats(next);
    setEditIdx(-1);
    onChanged?.(next);
    toast.success("Nama kategori diperbarui");
  };

  const handleDelete = (name) => {
    if (name === "Lainnya") {
      toast.error('Kategori "Lainnya" tidak bisa dihapus');
      return;
    }
    const next = saveCategories(cats.filter((c) => c !== name));
    setCats(next);
    onChanged?.(next);
    toast.success(`Kategori "${name}" dihapus`);
  };

  const handleReset = () => {
    const next = resetDefaultCategories();
    setCats(next);
    onChanged?.(next);
    toast.success("Kategori dikembalikan ke daftar bawaan");
  };
    return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-lg font-extrabold">Kelola Kategori Produk</DialogTitle>
          <DialogDescription>
            Tambah, ubah nama, atau hapus kategori sesuai jenis usaha toko Anda.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleAdd} className="flex gap-2">
          <Input
            placeholder="Nama kategori baru (misal: Minuman / ATK)..."
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="h-10 text-sm"
          />
          <Button type="submit" className="h-10 shrink-0 bg-emerald-600 px-3.5 font-bold text-white hover:bg-emerald-700">
            <Plus className="mr-1 h-4 w-4" /> Tambah
          </Button>
        </form>

        <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
          {cats.map((c, idx) => (
            <div key={`${c}-${idx}`} className="flex items-center justify-between gap-2 rounded-xl border bg-slate-50 px-3 py-2">
              {editIdx === idx ? (
                <div className="flex flex-1 items-center gap-1.5">
                  <Input
                    value={editVal}
                    onChange={(e) => setEditVal(e.target.value)}
                    className="h-8 bg-white text-xs font-semibold"
                    autoFocus
                  />
                  <button type="button" onClick={() => saveEdit(idx)} className="rounded-lg bg-emerald-600 p-1.5 text-white hover:bg-emerald-700">
                    <Check className="h-3.5 w-3.5" />
                  </button>
                  <button type="button" onClick={() => setEditIdx(-1)} className="rounded-lg border bg-white p-1.5 text-slate-500 hover:bg-slate-100">
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <>
                  <span className="text-xs font-bold text-slate-800">{c}</span>
                  {c !== "Lainnya" && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => startEdit(idx, c)}
                        className="rounded-lg border bg-white p-1.5 text-slate-600 hover:bg-slate-100"
                        title="Ubah nama kategori"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(c)}
                        className="rounded-lg border border-red-200 bg-white p-1.5 text-red-600 hover:bg-red-50"
                        title="Hapus kategori"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between border-t pt-3">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset Bawaan
          </button>
          <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            Selesai
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
