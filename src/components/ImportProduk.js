import { useState } from "react";
import { toast } from "sonner";
import { useData } from "../context/DataContext";
import { errMsg } from "../lib/api";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "./ui/dialog";
import { Button } from "./ui/button";

const HEADER = ["barcode", "nama", "kategori", "hargaModal", "hargaJual", "hargaGrosir", "stok"];
const MAKS = 200;
const angka = (v) => Number(String(v || "").replace(/[^\d]/g, "")) || 0;

// Membaca CSV dengan pemisah koma atau titik koma (Excel Indonesia)
function parseCSV(text) {
  const t = text.replace(/^\uFEFF/, "");
  const first = t.split(/\r?\n/)[0];
  const sep = first.split(";").length > first.split(",").length ? ";" : ",";
  const rows = [];
  let row = [], cell = "", quoted = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (quoted) {
      if (c === '"' && t[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === sep) { row.push(cell); cell = ""; }
    else if (c === "\n") { row.push(cell.replace(/\r$/, "")); rows.push(row); row = []; cell = ""; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell.replace(/\r$/, "")); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim()));
}

export function bacaProduk(text, existing) {
  const rows = parseCSV(text);
  const head = (rows.shift() || []).map((h) => h.trim().toLowerCase());
  const col = (name) => head.indexOf(name.toLowerCase());
  if (col("barcode") < 0 || col("nama") < 0 || col("hargaJual") < 0) {
    return { ok: [], skip: ["Judul kolom harus berisi: barcode, nama, hargaJual. Pakai file contoh."] };
  }
  const seen = new Set(existing.map((p) => String(p.barcode).trim()));
  const ok = [], skip = [];
  rows.forEach((r, i) => {
    const get = (name) => String(r[col(name)] ?? "").trim();
    const barcode = get("barcode"), namaProduk = get("nama"), hargaJual = angka(get("hargaJual"));
    const baris = `Baris ${i + 2}`;
    if (!barcode || !namaProduk || !hargaJual) skip.push(`${baris}: barcode, nama, atau harga jual kosong`);
    else if (/^\d+([.,]\d+)?E\+\d+$/i.test(barcode)) skip.push(`${baris}: barcode rusak oleh Excel (${barcode}), ubah kolom jadi Teks`);
    else if (seen.has(barcode)) skip.push(`${baris}: barcode ${barcode} sudah ada`);
    else {
      seen.add(barcode);
      ok.push({
        barcode, namaProduk, nomorPart: "", tipeMobil: "",
        kategori: get("kategori") || "Lainnya",
        hargaModal: angka(get("hargaModal")),
        hargaJual,
        hargaBengkel: angka(get("hargaGrosir")) || hargaJual,
        stok: angka(get("stok")),
      });
    }
  });
  return { ok, skip };
}

const unduhContoh = () => {
  const csv = "\uFEFF" + HEADER.join(";") + "\r\nCONTOH001;Nama Barang Contoh;Lainnya;10000;15000;14000;5\r\n";
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  a.download = "contoh-produk.csv";
  a.click();
  URL.revokeObjectURL(a.href);
};

export default function ImportProduk() {
  const { produk, act } = useData();
  const [open, setOpen] = useState(false);
  const [hasil, setHasil] = useState(null);
  const [proses, setProses] = useState(0);

  const pilih = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) setHasil(bacaProduk(await file.text(), produk));
  };

  const impor = async () => {
    const list = hasil.ok.slice(0, MAKS);
    let n = 0;
    try {
      for (const p of list) {
        await act("saveProduct", p);
        setProses(++n);
        await new Promise((r) => setTimeout(r, 30));
      }
      toast.success(`${n} produk berhasil diimpor.`);
      setOpen(false);
    } catch (err) {
      toast.error(`Berhenti setelah ${n} produk: ${errMsg(err)}`);
    } finally {
      setProses(0);
      setHasil(null);
    }
  };

  return (
    <>
      <Button variant="outline" className="h-11 rounded-xl text-xs font-extrabold" onClick={() => setOpen(true)}>Impor CSV</Button>
      <Dialog open={open} onOpenChange={(o) => { if (!proses) { setOpen(o); setHasil(null); } }}>
        <DialogContent className="max-h-[90vh] overflow-y-auto rounded-3xl sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Impor Produk dari CSV</DialogTitle>
            <DialogDescription>Isi file contoh di Excel, simpan sebagai CSV, lalu pilih di sini. Produk yang sudah ada tidak diubah. Maksimal {MAKS} produk sekali impor.</DialogDescription>
          </DialogHeader>
          <Button variant="outline" onClick={unduhContoh}>Unduh file contoh</Button>
          <input type="file" accept=".csv,text/csv" onChange={pilih} disabled={!!proses} className="text-sm" />
          {hasil && (
            <div className="space-y-2 text-sm">
              <p className="font-bold">{hasil.ok.length} siap diimpor, {hasil.skip.length} dilewati.</p>
              <ul className="max-h-32 overflow-y-auto text-xs text-slate-500">
                {hasil.skip.slice(0, 50).map((s) => <li key={s}>{s}</li>)}
              </ul>
              <Button className="w-full" disabled={!hasil.ok.length || !!proses} onClick={impor}>
                {proses ? `Menyimpan ${proses}...` : `Impor ${Math.min(hasil.ok.length, MAKS)} produk`}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
