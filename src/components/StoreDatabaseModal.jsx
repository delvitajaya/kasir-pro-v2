import { useState } from "react";
import { Database, Download, Package, ReceiptText, BookOpen, Truck, Wallet, X } from "lucide-react";
import { toast } from "sonner";
import { useData } from "../context/DataContext";
import { rupiah } from "../lib/format";

const TABS = [
  { id: "produk", label: "Produk", icon: Package },
  { id: "penjualan", label: "Penjualan", icon: ReceiptText },
  { id: "kasbon", label: "Kasbon", icon: BookOpen },
  { id: "pembelian", label: "Pembelian", icon: Truck },
  { id: "keuangan", label: "Keuangan", icon: Wallet },
];

export default function StoreDatabaseModal({ open, onClose }) {
  const { produk = [], penjualan = [], kasbon = [], pembelian = [], keuangan = [], settings } = useData();
  const [tab, setTab] = useState("produk");

  if (!open) return null;

  const datasets = { produk, penjualan, kasbon, pembelian, keuangan };
  const activeRows = datasets[tab] || [];

const downloadCsv = () => {
  if (!activeRows.length) {
    toast.error(`Data ${tab} masih kosong.`);
    return;
  }
  const headers = Object.keys(activeRows[0]).filter((k) => k !== "items" && k !== "riwayatBayar");
  const csvLines = [
    headers.join(","),
    ...activeRows.map((row) =>
      headers.map((h) => `"${String(row[h] ?? "").replace(/"/g, '""')}"`).join(",")
    ),
  ];
  // Tambahkan \uFEFF (BOM) agar Microsoft Excel membaca kolom & karakter dengan benar
  const blob = new Blob(["\uFEFF" + csvLines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `Database_${settings?.username || "Toko"}_${tab}_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
  toast.success(`Backup data ${tab} berhasil diunduh!`);
};
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 backdrop-blur-xs">
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col rounded-3xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-100 text-emerald-700">
              <Database className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-slate-900">
                Database Toko (@{settings?.username || "toko"})
              </h3>
              <p className="text-[11px] text-slate-500">
                Pratinjau &amp; unduh cadangan data cloud toko Anda kapan saja.
              </p>
            </div>
          </div>
          <button onClick={onClose} className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-slate-50 px-5 py-3">
          <div className="flex flex-wrap gap-1.5">
            {TABS.map((t) => {
              const Icon = t.icon;
              const count = (datasets[t.id] || []).length;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-extrabold transition-all ${
                    tab === t.id
                      ? "bg-slate-900 text-white shadow-2xs"
                      : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" /> {t.label} ({count})
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={downloadCsv}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-extrabold text-white hover:bg-emerald-800"
          >
            <Download className="h-3.5 w-3.5" /> Unduh Excel/CSV
          </button>
        </div>

        <div className="flex-1 overflow-auto p-4">
          {!activeRows.length ? (
            <div className="py-12 text-center text-xs text-slate-500">
              Belum ada data tercatat pada tabel <b>{tab}</b>.
            </div>
          ) : (
            <table className="w-full border-collapse text-left text-xs">
              <thead className="bg-slate-100 text-[11px] font-extrabold uppercase text-slate-700">
                <tr>
                  <th className="border border-slate-200 px-2.5 py-2">No</th>
                  {tab === "produk" && (
                    <>
                      <th className="border border-slate-200 px-2.5 py-2">Barcode</th>
                      <th className="border border-slate-200 px-2.5 py-2">Nama Barang</th>
                      <th className="border border-slate-200 px-2.5 py-2">Harga Jual</th>
                      <th className="border border-slate-200 px-2.5 py-2">Stok</th>
                    </>
                  )}
                  {tab === "penjualan" && (
                    <>
                      <th className="border border-slate-200 px-2.5 py-2">ID Nota</th>
                      <th className="border border-slate-200 px-2.5 py-2">Tanggal</th>
                      <th className="border border-slate-200 px-2.5 py-2">Metode</th>
                      <th className="border border-slate-200 px-2.5 py-2">Total</th>
                    </>
                  )}
                  {tab === "kasbon" && (
                    <>
                      <th className="border border-slate-200 px-2.5 py-2">Pelanggan</th>
                      <th className="border border-slate-200 px-2.5 py-2">Total Hutang</th>
                      <th className="border border-slate-200 px-2.5 py-2">Sisa</th>
                      <th className="border border-slate-200 px-2.5 py-2">Status</th>
                    </>
                  )}
                  {tab === "pembelian" && (
                    <>
                      <th className="border border-slate-200 px-2.5 py-2">Supplier</th>
                      <th className="border border-slate-200 px-2.5 py-2">Tanggal</th>
                      <th className="border border-slate-200 px-2.5 py-2">Total Belanja</th>
                    </>
                  )}
                  {tab === "keuangan" && (
                    <>
                      <th className="border border-slate-200 px-2.5 py-2">Tanggal</th>
                      <th className="border border-slate-200 px-2.5 py-2">Jenis / Kategori</th>
                      <th className="border border-slate-200 px-2.5 py-2">Dompet</th>
                      <th className="border border-slate-200 px-2.5 py-2">Nominal</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody>
                {activeRows.slice(0, 100).map((r, idx) => (
                  <tr key={idx} className="hover:bg-slate-50">
                    <td className="border border-slate-200 px-2.5 py-1.5 font-mono text-slate-500">{idx + 1}</td>
                    {tab === "produk" && (
                      <>
                        <td className="border border-slate-200 px-2.5 py-1.5 font-mono">{r.barcode}</td>
                        <td className="border border-slate-200 px-2.5 py-1.5 font-bold">{r.namaProduk}</td>
                        <td className="border border-slate-200 px-2.5 py-1.5 font-mono">{rupiah(r.hargaJual)}</td>
                        <td className="border border-slate-200 px-2.5 py-1.5 font-mono font-bold">{r.stok}</td>
                      </>
                    )}
                    {tab === "penjualan" && (
                      <>
                        <td className="border border-slate-200 px-2.5 py-1.5 font-mono">{r.idTransaksi}</td>
                        <td className="border border-slate-200 px-2.5 py-1.5">{String(r.tanggal).slice(0, 10)}</td>
                        <td className="border border-slate-200 px-2.5 py-1.5">{r.metodeBayar}</td>
                        <td className="border border-slate-200 px-2.5 py-1.5 font-mono font-bold">{rupiah(r.total)}</td>
                      </>
                    )}
                    {tab === "kasbon" && (
                      <>
                        <td className="border border-slate-200 px-2.5 py-1.5 font-bold">{r.namaPelanggan}</td>
                        <td className="border border-slate-200 px-2.5 py-1.5 font-mono">{rupiah(r.totalHutang)}</td>
                        <td className="border border-slate-200 px-2.5 py-1.5 font-mono text-rose-700">{rupiah(r.sisaHutang)}</td>
                        <td className="border border-slate-200 px-2.5 py-1.5">{r.status}</td>
                      </>
                    )}
                    {tab === "pembelian" && (
                      <>
                        <td className="border border-slate-200 px-2.5 py-1.5 font-bold">{r.namaSupplier}</td>
                        <td className="border border-slate-200 px-2.5 py-1.5">{String(r.tanggal).slice(0, 10)}</td>
                        <td className="border border-slate-200 px-2.5 py-1.5 font-mono font-bold">{rupiah(r.total)}</td>
                      </>
                    )}
                    {tab === "keuangan" && (
                      <>
                        <td className="border border-slate-200 px-2.5 py-1.5">{r.tanggal}</td>
                        <td className="border border-slate-200 px-2.5 py-1.5">{r.jenis} — {r.kategori}</td>
                        <td className="border border-slate-200 px-2.5 py-1.5">{r.dompet}</td>
                        <td className="border border-slate-200 px-2.5 py-1.5 font-mono font-bold">{rupiah(r.nominal)}</td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
