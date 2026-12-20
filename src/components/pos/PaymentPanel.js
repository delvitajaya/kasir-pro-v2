import { useState } from "react";
import { Banknote, QrCode, Landmark, NotebookPen, Loader2, Maximize2, X } from "lucide-react";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Button } from "../ui/button";
import { rupiah, phoneKey, addDaysISO } from "../../lib/format";
import { useData } from "../../context/DataContext";

const METHODS = Array.of(
  { id: "Tunai", icon: Banknote },
  { id: "QRIS", icon: QrCode },
  { id: "Transfer", icon: Landmark },
  { id: "Kasbon", icon: NotebookPen }
);
const PECAHAN = Array.of(10000, 20000, 50000, 100000);
const TEMPO = Array.of(7, 14, 30);
const toNum = (v) => Number(String(v).replace(/\D/g, "")) || 0;

const handleMoneyChange = (e, onNum) => {
  const el = e.target;
  const raw = el.value;
  const cursor = el.selectionStart ?? raw.length;
  const digitsBefore = raw.slice(0, cursor).replace(/\D/g, "").length;
  const num = toNum(raw);
  const formatted = num ? num.toLocaleString("id-ID") : "";

  onNum(num);

  requestAnimationFrame(() => {
    if (!el || document.activeElement !== el) return;
    if (digitsBefore === 0) {
      el.setSelectionRange(0, 0);
      return;
    }
    let seen = 0;
    let nextPos = formatted.length;
    for (let i = 0; i < formatted.length; i++) {
      if (/\d/.test(formatted[i])) {
        seen++;
        if (seen === digitsBefore) {
          nextPos = i + 1;
          break;
        }
      }
    }
    el.setSelectionRange(nextPos, nextPos);
  });
};

const Tunai = ({ total, pay, setPay }) => {
  const kembali = pay.uang - total;
  const cukup = kembali >= 0;
  return (
    <div className="space-y-2">
      <Label className="text-xs font-bold uppercase tracking-wider text-slate-500">Uang Diterima</Label>
      <Input
        data-testid="cash-received-input"
        inputMode="numeric"
        className="h-12 font-mono text-lg font-bold"
        value={pay.uang ? pay.uang.toLocaleString("id-ID") : ""}
        placeholder="0"
        onChange={(e) => handleMoneyChange(e, (num) => setPay({ ...pay, uang: num }))}
      />
      <div className="grid grid-cols-5 gap-1.5">
        <button
          type="button"
          data-testid="cash-quick-exact"
          onClick={() => setPay({ ...pay, uang: total })}
          style={{ backgroundColor: "#ffffff", color: "#240b2c", borderColor: "#f472b6" }}
          className="h-11 rounded-lg border text-[11px] font-extrabold shadow-2xs"
        >
          Uang Pas
        </button>
        {PECAHAN.map((p) => (
          <button
            type="button"
            key={p}
            data-testid={`cash-quick-${p}`}
            onClick={() => setPay({ ...pay, uang: p })}
            className="h-11 rounded-lg border bg-white font-mono text-[11px] font-bold hover:border-emerald-500"
          >
            {p / 1000}rb
          </button>
        ))}
      </div>
      <div
        style={{
          backgroundColor: cukup ? "#15803d" : "#b91c1c",
          color: "#ffffff",
        }}
        className="flex items-center justify-between rounded-xl px-3.5 py-2.5 shadow-sm"
      >
        <span style={{ color: "#ffffff" }} className="text-sm font-extrabold">
          {cukup ? "Kembalian" : "Kurang"}
        </span>
        <span
          data-testid="cash-change-amount"
          style={{ color: "#ffffff" }}
          className="font-mono text-base font-extrabold"
        >
          {rupiah(Math.abs(kembali))}
        </span>
      </div>
    </div>
  );
};
const QrisBox = ({ total, settings }) => {
  const [zoomed, setZoomed] = useState(false);
  const qrisImg = settings?.qrisImage || "";

  if (!qrisImg) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-center text-xs text-amber-900">
        <p className="font-bold">Gambar QRIS Toko belum diunggah.</p>
        <p className="mt-0.5 text-[11px]">Buka <b>Pengaturan</b> (Mode Owner) untuk mengunggah kode QRIS toko Anda.</p>
      </div>
    );
  }

  return (
    <>
      <div className="rounded-2xl border border-pink-200 bg-white p-3 text-center shadow-2xs">
        <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
          Scan QRIS · {settings?.namaToko || "Toko"}
        </p>
        <p className="mt-0.5 font-mono text-base font-extrabold text-emerald-700">{rupiah(total)}</p>
        <img
          src={qrisImg}
          alt="Kode QRIS Toko"
          onClick={() => setZoomed(true)}
          className="mx-auto mt-2 max-h-48 w-auto cursor-pointer rounded-xl border border-slate-200 bg-white p-1.5 object-contain"
        />
        <button
          type="button"
          onClick={() => setZoomed(true)}
          className="mt-2 inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
        >
          <Maximize2 className="h-3 w-3" /> Perbesar QRIS
        </button>
      </div>

      {zoomed && (
        <div
          onClick={() => setZoomed(false)}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/85 p-4 text-white backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl bg-white p-5 text-center text-slate-900 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                QRIS {settings?.namaToko || "Toko"}
              </span>
              <button
                type="button"
                onClick={() => setZoomed(false)}
                className="rounded-full bg-slate-100 p-1.5 text-slate-600 hover:bg-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 font-mono text-2xl font-extrabold text-emerald-700">{rupiah(total)}</p>
            <img
              src={qrisImg}
              alt="Kode QRIS Toko"
              className="mx-auto mt-3 max-h-[60vh] w-full rounded-2xl border border-slate-200 bg-white p-2 object-contain"
            />
            <p className="mt-2 text-xs text-slate-500">Tunjukkan layar ini ke pembeli untuk scan pembayaran</p>
          </div>
        </div>
      )}
    </>
  );
};

const PhoneInput = ({ testid, className, pay, setPay, known }) => {
  const onChange = (e) => {
    const hp = e.target.value;
    const nama = known[phoneKey(hp)];
    setPay({ ...pay, hp, nama: nama && !pay.nama.trim() ? nama : pay.nama });
  };
  const match = known[phoneKey(pay.hp)];
  return (
    <div className="min-w-0">
      <Input data-testid={testid} inputMode="tel" className={className} placeholder="No HP/WA (opsional)" value={pay.hp} onChange={onChange} />
      {match && <p data-testid={`${testid}-match`} className="mt-0.5 truncate text-[11px] font-semibold text-emerald-700">Pelanggan dikenal: {match}</p>}
    </div>
  );
};

const Kasbon = ({ total, pay, setPay, known }) => (
  <div className="space-y-2 rounded-xl border border-orange-200 bg-orange-50/60 p-3">
    <Input data-testid="kasbon-name-input" list="pelanggan-list" className="h-11 bg-white" placeholder="Nama Pelanggan (wajib)" value={pay.nama} onChange={(e) => setPay({ ...pay, nama: e.target.value })} />
    <PhoneInput testid="kasbon-phone-input" className="h-11 bg-white" pay={pay} setPay={setPay} known={known} />
    <div className="flex items-center gap-2">
      <Label className="w-28 text-xs font-bold text-slate-600">DP / Uang Muka</Label>
      <Input
        data-testid="kasbon-dp-input"
        inputMode="numeric"
        className="h-11 bg-white font-mono"
        value={pay.dp ? pay.dp.toLocaleString("id-ID") : ""}
        placeholder="0"
        onChange={(e) => handleMoneyChange(e, (num) => setPay({ ...pay, dp: num }))}
      />
    </div>
    <div className="flex flex-wrap items-center gap-2">
      <Label className="w-28 text-xs font-bold text-slate-600">Jatuh Tempo</Label>
      <Input data-testid="kasbon-due-date-input" type="date" className="h-11 w-40 bg-white font-mono" value={pay.tempo || addDaysISO(14)} onChange={(e) => setPay({ ...pay, tempo: e.target.value })} />
      {TEMPO.map((d) => (
        <button key={d} type="button" data-testid={`kasbon-due-${d}`} onClick={() => setPay({ ...pay, tempo: addDaysISO(d) })} className="h-9 rounded-lg border bg-white px-2 text-[11px] font-bold hover:border-orange-400">{d} hr</button>
      ))}
    </div>
    <div className="flex justify-between text-sm font-bold text-orange-800">
      <span>Sisa Kasbon</span><span data-testid="kasbon-remaining-amount" className="font-mono">{rupiah(Math.max(0, total - pay.dp))}</span>
    </div>
  </div>
);

export default function PaymentPanel({ total, pay, setPay, onSubmit, saving, disabled }) {
  const { penjualan, kasbon, settings } = useData();
  const all = penjualan.concat(kasbon).sort((a, b) => new Date(a.tanggal) - new Date(b.tanggal));
  const customers = Array.from(new Set(all.map((x) => String(x.namaPelanggan || "").trim()).filter(Boolean)));
  const known = {};
  all.forEach((x) => { const k = phoneKey(x.noHp); if (k && x.namaPelanggan) known[k] = String(x.namaPelanggan).trim(); });

  return (
    <div className="space-y-3">
      <div className="flex items-end justify-between">
        <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Total Belanja</span>
        <span data-testid="cart-total-amount" className="font-mono text-3xl font-extrabold tracking-tight text-slate-900">{rupiah(total)}</span>
      </div>
      <div className="grid grid-cols-4 gap-1.5">
        {METHODS.map((m) => {
          const active = pay.metode === m.id;
          return (
            <button
              type="button"
              key={m.id}
              data-testid={`payment-method-${m.id.toLowerCase()}`}
              onClick={() => setPay({ ...pay, metode: m.id })}
              style={
                active
                  ? {
                      backgroundColor: "#ffffff",
                      color: "#240b2c",
                      borderColor: "#be185d",
                      boxShadow: "0 4px 12px rgba(190, 24, 93, 0.28)",
                    }
                  : {
                      backgroundColor: "rgba(148, 163, 184, 0.16)",
                      color: "inherit",
                      borderColor: "rgba(148, 163, 184, 0.35)",
                    }
              }
              className="flex h-14 flex-col items-center justify-center gap-0.5 rounded-xl border-2 text-[11px] font-extrabold transition-all"
            >
              <m.icon style={active ? { color: "#be185d" } : undefined} className="h-4 w-4" />
              <span style={active ? { color: "#240b2c" } : undefined}>{m.id}</span>
            </button>
          );
        })}
      </div>
      {pay.metode === "Tunai" && <Tunai total={total} pay={pay} setPay={setPay} />}
      {pay.metode === "QRIS" && <QrisBox total={total} settings={settings} />}
      {pay.metode === "Kasbon" && <Kasbon total={total} pay={pay} setPay={setPay} known={known} />}
      {pay.metode !== "Kasbon" && (
        <div className="grid grid-cols-2 gap-2">
          <Input data-testid="customer-name-input" list="pelanggan-list" className="h-10 text-sm" placeholder="Nama Pelanggan (opsional)" value={pay.nama} onChange={(e) => setPay({ ...pay, nama: e.target.value })} />
          <PhoneInput testid="customer-phone-input" className="h-10 text-sm" pay={pay} setPay={setPay} known={known} />
        </div>
      )}
      <datalist id="pelanggan-list">{customers.map((c) => <option key={c} value={c} />)}</datalist>
      <Button data-testid="checkout-submit-button" disabled={disabled || saving} onClick={onSubmit} className="h-14 w-full text-base font-extrabold">
        {saving ? <><Loader2 className="mr-2 h-5 w-5 animate-spin" /> Menyimpan...</> : `Simpan Transaksi · ${rupiah(total)}`}
      </Button>
    </div>
  );
}
