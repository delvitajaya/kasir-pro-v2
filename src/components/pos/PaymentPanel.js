import { useState } from "react";
import { toast } from "sonner";
import { Banknote, QrCode, Landmark, NotebookPen, Loader2, Maximize2, X } from "lucide-react";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Button } from "../ui/button";
import { rupiah, phoneKey, addDaysISO } from "../../lib/format";
import { useData } from "../../context/DataContext";

const METHODS = [
  { id: "Tunai", icon: Banknote },
  { id: "QRIS", icon: QrCode },
  { id: "Transfer", icon: Landmark },
  { id: "Kasbon", icon: NotebookPen },
];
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

const Tunai = ({ total, pay, setPay, onEnterSubmit }) => {
  const kembali = pay.uang - total;
  const cukup = kembali >= 0;

  const handleCashKeyDown = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (!pay.uang || pay.uang <= 0) {
        toast.warning("Masukkan nominal uang yang diterima terlebih dahulu!");
        return;
      }
      if (pay.uang < total) {
        toast.error("Nominal uang diterima masih kurang dari total tagihan!");
        return;
      }
      if (onEnterSubmit) onEnterSubmit();
    }
  };

  return (
    <div className="space-y-2.5 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3">
      <div className="flex items-center justify-between">
        <Label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
          Uang Diterima (Wajib Input · Enter = Bayar)
        </Label>
        {pay.uang > 0 && (
          <button
            type="button"
            onClick={() => setPay({ ...pay, uang: 0 })}
            className="text-[11px] font-bold text-slate-400 hover:text-rose-600"
          >
            Reset
          </button>
        )}
      </div>
      <Input
        data-testid="cash-received-input"
        inputMode="numeric"
        className="h-12 bg-white font-mono-code text-lg font-extrabold text-slate-900"
        value={pay.uang ? pay.uang.toLocaleString("id-ID") : ""}
        placeholder="Ketik nominal uang diterima..."
        onChange={(e) => handleMoneyChange(e, (num) => setPay({ ...pay, uang: num }))}
        onKeyDown={handleCashKeyDown}
      />
      <div className="grid grid-cols-5 gap-1.5">
        <button
          type="button"
          data-testid="cash-quick-exact"
          onClick={() => setPay({ ...pay, uang: total })}
          className="btn-press h-10 rounded-xl border border-blue-200 bg-blue-50 text-[11px] font-extrabold text-blue-700 hover:bg-blue-100"
        >
          Pas
        </button>
        {PECAHAN.map((p) => (
          <button
            type="button"
            key={p}
            data-testid={`cash-quick-${p}`}
            onClick={() => setPay({ ...pay, uang: p })}
            className="btn-press h-10 rounded-xl border border-slate-200 bg-white font-mono-code text-[11px] font-bold text-slate-700 hover:border-blue-400 hover:text-blue-700"
          >
            {p / 1000}rb
          </button>
        ))}
      </div>
      <div
        className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-white shadow-xs ${
          cukup ? "bg-emerald-600" : "bg-rose-600"
        }`}
      >
        <span className="text-xs font-extrabold uppercase tracking-wider">
          {cukup ? "Kembalian" : "Kurang Bayar"}
        </span>
        <span
          data-testid="cash-change-amount"
          className="font-mono-code text-base font-extrabold"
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
      <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-3.5 text-center text-xs text-amber-900">
        <p className="font-bold">Gambar QRIS Toko belum diunggah.</p>
        <p className="mt-1 text-[11px] text-amber-800">
          Buka <b>Pengaturan Toko</b> (Mode Owner) untuk mengunggah kode QRIS toko Anda.
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="rounded-2xl border border-blue-200 bg-blue-50/40 p-3.5 text-center">
        <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
          Scan QRIS · {settings?.namaToko || "Toko"}
        </p>
        <p className="mt-0.5 font-mono-code text-lg font-extrabold text-blue-700">{rupiah(total)}</p>
        <img
          src={qrisImg}
          alt="Kode QRIS Toko"
          onClick={() => setZoomed(true)}
          className="mx-auto mt-2 max-h-44 w-auto cursor-pointer rounded-xl border border-slate-200 bg-white p-1.5 object-contain shadow-2xs"
        />
        <button
          type="button"
          onClick={() => setZoomed(true)}
          className="btn-press mt-2.5 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-bold text-slate-700 shadow-2xs hover:bg-slate-50"
        >
          <Maximize2 className="h-3 w-3 text-blue-600" /> Perbesar Layar QRIS
        </button>
      </div>

      {zoomed && (
        <div
          onClick={() => setZoomed(false)}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-slate-950/85 p-4 text-white backdrop-blur-xs"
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
            <p className="mt-1 font-mono-code text-2xl font-extrabold text-blue-700">
              {rupiah(total)}
            </p>
            <img
              src={qrisImg}
              alt="Kode QRIS Toko"
              className="mx-auto mt-3 max-h-[60vh] w-full rounded-2xl border border-slate-200 bg-white p-2 object-contain"
            />
            <p className="mt-2.5 text-xs text-slate-500">
              Tunjukkan layar ini ke pembeli untuk scan pembayaran
            </p>
          </div>
        </div>
      )}
    </>
  );
};

const PhoneInput = ({ testid, className, pay, setPay, known, onEnterSubmit }) => {
  const onChange = (e) => {
    const hp = e.target.value;
    const nama = known[phoneKey(hp)];
    setPay({ ...pay, hp, nama: nama && !pay.nama.trim() ? nama : pay.nama });
  };
  const match = known[phoneKey(pay.hp)];
  return (
    <div className="min-w-0">
      <Input
        data-testid={testid}
        inputMode="tel"
        className={className}
        placeholder="No HP/WA (opsional)"
        value={pay.hp}
        onChange={onChange}
        onKeyDown={(e) => {
          if (e.key === "Enter" && onEnterSubmit) {
            e.preventDefault();
            onEnterSubmit();
          }
        }}
      />
      {match && (
        <p
          data-testid={`${testid}-match`}
          className="mt-0.5 truncate text-[11px] font-semibold text-blue-700"
        >
          Pelanggan dikenal: {match}
        </p>
      )}
    </div>
  );
};

const Kasbon = ({ total, pay, setPay, known, onEnterSubmit }) => (
  <div className="space-y-2.5 rounded-2xl border border-amber-200 bg-amber-50/60 p-3">
    <Input
      data-testid="kasbon-name-input"
      list="pelanggan-list"
      className="h-10 bg-white text-sm font-semibold"
      placeholder="Nama Pelanggan (wajib)"
      value={pay.nama}
      onChange={(e) => setPay({ ...pay, nama: e.target.value })}
    />
    <PhoneInput
      testid="kasbon-phone-input"
      className="h-10 bg-white text-sm"
      pay={pay}
      setPay={setPay}
      known={known}
    />
    <div className="flex items-center justify-between gap-2">
      <Label className="text-xs font-bold text-slate-600">DP / Uang Muka</Label>
      <Input
        data-testid="kasbon-dp-input"
        inputMode="numeric"
        className="h-10 w-40 bg-white text-right font-mono-code font-bold"
        value={pay.dp ? pay.dp.toLocaleString("id-ID") : ""}
        placeholder="0 (Enter = Simpan)"
        onChange={(e) => handleMoneyChange(e, (num) => setPay({ ...pay, dp: num }))}
        onKeyDown={(e) => {
          if (e.key === "Enter" && onEnterSubmit) {
            e.preventDefault();
            onEnterSubmit();
          }
        }}
      />
    </div>
    <div className="flex flex-wrap items-center justify-between gap-1.5">
      <Label className="text-xs font-bold text-slate-600">Jatuh Tempo</Label>
      <div className="flex items-center gap-1">
        <Input
          data-testid="kasbon-due-date-input"
          type="date"
          className="h-9 w-36 bg-white font-mono-code text-xs"
          value={pay.tempo || addDaysISO(14)}
          onChange={(e) => setPay({ ...pay, tempo: e.target.value })}
        />
        {TEMPO.map((d) => (
          <button
            key={d}
            type="button"
            data-testid={`kasbon-due-${d}`}
            onClick={() => setPay({ ...pay, tempo: addDaysISO(d) })}
            className="btn-press h-9 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-bold text-slate-700 hover:border-amber-400"
          >
            {d}h
          </button>
        ))}
      </div>
    </div>
    <div className="flex items-center justify-between border-t border-amber-200/80 pt-2 text-sm font-extrabold text-amber-900">
      <span>Sisa Kasbon</span>
      <span data-testid="kasbon-remaining-amount" className="font-mono-code">
        {rupiah(Math.max(0, total - pay.dp))}
      </span>
    </div>
  </div>
);
export default function PaymentPanel({ total, pay, setPay, onSubmit, saving, disabled }) {
  const { penjualan, kasbon, settings } = useData();
  const all = penjualan.concat(kasbon).sort((a, b) => new Date(a.tanggal) - new Date(b.tanggal));
  const customers = Array.from(
    new Set(all.map((x) => String(x.namaPelanggan || "").trim()).filter(Boolean))
  );
  const known = {};
  all.forEach((x) => {
    const k = phoneKey(x.noHp);
    if (k && x.namaPelanggan) known[k] = String(x.namaPelanggan).trim();
  });

  const safeSubmit = () => {
    if (!disabled && !saving && onSubmit) onSubmit();
  };

  return (
    <div className="space-y-3">
      <div className="flex items-baseline justify-between rounded-2xl bg-slate-900 px-4 py-3 text-white">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
          Total Tagihan
        </span>
        <span
          data-testid="cart-total-amount"
          className="font-mono-code text-2xl font-extrabold tracking-tight text-white"
        >
          {rupiah(total)}
        </span>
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
              className={`btn-press flex h-14 flex-col items-center justify-center gap-1 rounded-xl border text-[11px] font-extrabold transition-all ${
                active
                  ? "border-blue-600 bg-blue-600 text-white shadow-sm shadow-blue-600/20"
                  : "border-slate-200 bg-white text-slate-600 hover:border-blue-300 hover:bg-slate-50"
              }`}
            >
              <m.icon className={`h-4 w-4 ${active ? "text-white" : "text-slate-500"}`} />
              <span>{m.id}</span>
            </button>
          );
        })}
      </div>

      {pay.metode === "Tunai" && (
        <Tunai total={total} pay={pay} setPay={setPay} onEnterSubmit={safeSubmit} />
      )}
      {pay.metode === "QRIS" && <QrisBox total={total} settings={settings} />}
      {pay.metode === "Kasbon" && (
        <Kasbon total={total} pay={pay} setPay={setPay} known={known} onEnterSubmit={safeSubmit} />
      )}

      {pay.metode !== "Kasbon" && (
        <div className="grid grid-cols-2 gap-2">
          <Input
            data-testid="customer-name-input"
            list="pelanggan-list"
            className="h-10 text-xs"
            placeholder="Nama Pelanggan (opsional)"
            value={pay.nama}
            onChange={(e) => setPay({ ...pay, nama: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                safeSubmit();
              }
            }}
          />
          <PhoneInput
            testid="customer-phone-input"
            className="h-10 text-xs"
            pay={pay}
            setPay={setPay}
            known={known}
            onEnterSubmit={safeSubmit}
          />
        </div>
      )}

      <datalist id="pelanggan-list">
        {customers.map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>

      <Button
        data-testid="checkout-submit-button"
        disabled={disabled || saving}
        onClick={onSubmit}
        className="btn-press h-13 w-full rounded-xl bg-blue-600 text-sm font-extrabold text-white shadow-md shadow-blue-600/25 hover:bg-blue-700"
      >
        {saving ? (
          <>
            <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Menyimpan Transaksi...
          </>
        ) : (
          `Selesaikan Transaksi (Enter) · ${rupiah(total)}`
        )}
      </Button>
    </div>
  );
}
