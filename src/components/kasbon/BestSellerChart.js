import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Trophy } from "lucide-react";
import { useData } from "../../context/DataContext";
import { StockBadge } from "../pos/ProductTile";
import { useIsDesktop } from "../../hooks/useIsDesktop";

const DAY = 864e5;
const fmtD = (t) => new Date(t).toLocaleDateString("id-ID", { day: "2-digit", month: "short" });

export default function BestSellerChart() {
  const { penjualan, produk } = useData();
  const [week, setWeek] = useState(0);
  const desktop = useIsDesktop();
  const end = useMemo(() => Date.now() - week * 7 * DAY, [week]);
  const start = end - 7 * DAY;

  const top = useMemo(() => {
    const m = {};
    penjualan.forEach((s) => {
      const t = new Date(s.tanggal).getTime();
      if (t < start || t > end) return;
      s.items.forEach((i) => {
        const k = String(i.barcode || i.namaProduk);
        m[k] = m[k] || { barcode: k, nama: i.namaProduk, qty: 0 };
        m[k].qty += i.qty;
      });
    });
    return Object.values(m).sort((a, b) => b.qty - a.qty).slice(0, 8)
      .map((x) => ({ ...x, short: x.nama.length > 22 ? x.nama.slice(0, 21) + "…" : x.nama, stok: produk.find((p) => p.barcode === x.barcode)?.stok }));
  }, [penjualan, produk, start, end]);

  return (
    <div data-testid="best-seller-chart" className="overflow-hidden rounded-3xl border bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-extrabold"><Trophy className="h-5 w-5 text-amber-500" /> Sparepart Terlaris Mingguan</h2>
          <p className="text-xs text-slate-500">{fmtD(start)} – {fmtD(end)} · panduan restock</p>
        </div>
        <div className="flex rounded-full border p-0.5 text-xs font-bold">
          {[[0, "7 Hari Terakhir"], [1, "Minggu Sebelumnya"]].map(([k, l]) => (
            <button key={k} data-testid={`best-seller-week-${k}`} onClick={() => setWeek(k)} className={`rounded-full px-3 py-1.5 transition-colors ${week === k ? "bg-slate-900 text-white" : "text-slate-600"}`}>{l}</button>
          ))}
        </div>
      </div>
      {top.length ? (
        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="h-72 min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={top} layout="vertical" margin={{ left: 8, right: 16 }}>
                <CartesianGrid horizontal={false} stroke="#e2e8f0" />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="short" width={desktop ? 170 : 110} tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v) => [`${v} pcs`, "Terjual"]} labelFormatter={(_, p) => p?.[0]?.payload?.nama} />
                <Bar dataKey="qty" fill="#059669" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <ol className="min-w-0 space-y-1.5">
            {top.map((x, i) => (
              <li key={x.barcode} data-testid={`best-seller-item-${i}`} className="flex items-center gap-2 rounded-xl border px-3 py-2 text-sm">
                <span className="w-5 font-mono font-extrabold text-slate-400">{i + 1}</span>
                <span className="min-w-0 flex-1 truncate font-semibold">{x.nama}</span>
                <span className="font-mono text-xs font-bold">{x.qty} pcs</span>
                {x.stok !== undefined && <StockBadge stok={x.stok} />}
              </li>
            ))}
          </ol>
        </div>
      ) : (
        <p data-testid="best-seller-empty" className="py-10 text-center text-sm text-slate-500">Belum ada penjualan pada periode ini.</p>
      )}
    </div>
  );
}
