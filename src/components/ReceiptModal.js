import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  Bluetooth,
  FileDown,
  MessageCircle,
  Plus,
  Printer,
  Smartphone,
  CheckCircle2,
  Send,
  X,
} from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "./ui/dialog";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { useData } from "../context/DataContext";
import {
  receiptText,
  whatsappText,
  escposBytes,
  printBluetooth,
  printRawBT,
  isAndroid,
} from "../lib/receipt";
import { rupiah, tanggalID, waLink } from "../lib/format";

function buildStandardInvoiceHTML(sale, settings, autoSavePdf = false) {
  const toko = settings?.namaToko || "KasirKu Pro";
  const alamat = settings?.alamatToko || "";
  const penutup = settings?.pesanPenutup || "Terima kasih atas kunjungan Anda!";
  const items = Array.isArray(sale.items) ? sale.items : [];
  const rows = items
    .map(
      (it, idx) => `
      <tr>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:center;">${idx + 1}</td>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;">${it.namaProduk || "-"}</td>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:center;">${it.qty || 1}</td>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;">${rupiah(it.hargaJual || 0)}</td>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:700;">${rupiah(it.subtotal || 0)}</td>
      </tr>`
    )
    .join("");

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Struk-${sale.idTransaksi}</title>
  <style>
    @page { size: A4 portrait; margin: 16mm; }
    body { font-family: Arial, Helvetica, sans-serif; color: #0f172a; margin: 0; padding: 20px; }
    .box { max-width: 680px; margin: 0 auto; border: 1px solid #cbd5e1; border-radius: 12px; padding: 24px; }
    .head { display: flex; justify-content: space-between; border-bottom: 2px solid #1d4ed8; padding-bottom: 12px; margin-bottom: 16px; }
    .title { font-size: 20px; font-weight: 800; margin: 0; color: #0f172a; }
    .sub { font-size: 12px; color: #475569; margin: 4px 0 0; }
    .meta { font-size: 12px; line-height: 1.6; margin-bottom: 16px; display: flex; justify-content: space-between; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th { background: #f1f5f9; padding: 8px; text-align: left; border-bottom: 2px solid #cbd5e1; font-size: 12px; }
    .summary { margin-top: 16px; margin-left: auto; width: 260px; font-size: 13px; }
    .summary div { display: flex; justify-content: space-between; padding: 4px 0; }
    .total { font-size: 16px; font-weight: 800; border-top: 2px solid #0f172a; padding-top: 8px !important; margin-top: 4px; color: #1d4ed8; }
    .footer { margin-top: 28px; text-align: center; font-size: 12px; color: #475569; border-top: 1px dashed #cbd5e1; padding-top: 12px; }
    .tip { background: #eff6ff; color: #1e40af; padding: 8px 12px; border-radius: 8px; font-size: 12px; margin-bottom: 14px; text-align: center; }
    @media print { .tip { display: none; } .box { border: none; padding: 0; } }
  </style>
</head>
<body>
  <div class="box">
    ${autoSavePdf ? '<div class="tip">Pilih tujuan printer: <b>Simpan sebagai PDF / Save as PDF</b> untuk mengunduh file PDF nota ini.</div>' : ""}
    <div class="head">
      <div>
        <h1 class="title">${toko}</h1>
        ${alamat ? `<p class="sub">${alamat}</p>` : ""}
      </div>
      <div style="text-align:right;">
        <div style="font-weight:800;font-size:14px;color:#1d4ed8;">NOTA PEMBAYARAN</div>
        <div style="font-size:12px;color:#475569;">${sale.idTransaksi}</div>
      </div>
    </div>
    <div class="meta">
      <div>
        <div><b>Tanggal:</b> ${tanggalID(sale.tanggal)}</div>
        <div><b>Metode:</b> ${sale.metodeBayar || "Tunai"}</div>
      </div>
      <div style="text-align:right;">
        <div><b>Pelanggan:</b> ${sale.namaPelanggan || "Umum"}</div>
        ${sale.noHp ? `<div><b>No. HP:</b> ${sale.noHp}</div>` : ""}
      </div>
    </div>
    <table>
      <thead>
        <tr>
          <th style="width:36px;text-align:center;">No</th>
          <th>Nama Produk</th>
          <th style="width:60px;text-align:center;">Qty</th>
          <th style="width:110px;text-align:right;">Harga</th>
          <th style="width:120px;text-align:right;">Subtotal</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
    <div class="summary">
      <div class="total"><span>Total Belanja</span><span>${rupiah(sale.total || 0)}</span></div>
      <div><span>Dibayar</span><span>${rupiah(sale.uangDiterima || sale.total || 0)}</span></div>
      ${
        sale.metodeBayar === "Kasbon"
          ? `<div><span>Sisa Kasbon</span><span>${rupiah(sale.sisaKasbon || 0)}</span></div>`
          : `<div><span>Kembalian</span><span>${rupiah(sale.kembalian || 0)}</span></div>`
      }
    </div>
    <div class="footer">${penutup}</div>
  </div>
  <script>window.onload = function() { setTimeout(function() { window.print(); }, 250); };</script>
</body>
</html>`;
}
export default function ReceiptModal({ sale, open, onOpenChange, onNew, onClose }) {
  const { settings } = useData();
  const [printing, setPrinting] = useState(false);
  const [waPromptOpen, setWaPromptOpen] = useState(false);
  const [waPhoneInput, setWaPhoneInput] = useState("");
  const [attachPdfWithWa, setAttachPdfWithWa] = useState(false);
  const waInputRef = useRef(null);

  useEffect(() => {
    setWaPhoneInput(sale?.noHp || "");
    setWaPromptOpen(false);
    setAttachPdfWithWa(false);
  }, [sale]);

  const isOpen = open !== undefined ? open : Boolean(sale);

  const handleClose = (nextOpen) => {
    if (onOpenChange) onOpenChange(nextOpen);
    if (!nextOpen && onClose) onClose();
  };

  const fallback = () => {
    if (!sale) return;
    if (isAndroid()) {
      toast.info("Membuka aplikasi RawBT...");
      printRawBT(escposBytes(sale, settings));
    } else {
      window.print();
    }
  };

  const printBT = async () => {
    if (!sale) return;
    if (!navigator.bluetooth) {
      toast.info("Browser tidak mendukung Web Bluetooth, memakai cetak alternatif");
      return fallback();
    }
    setPrinting(true);
    try {
      await printBluetooth(escposBytes(sale, settings));
      toast.success("Struk berhasil dicetak");
    } catch (e) {
      if (e?.name === "NotFoundError") {
        toast.info("Pemilihan printer dibatalkan");
      } else {
        toast.error("Gagal cetak Bluetooth: " + (e?.message || e) + ". Memakai cetak alternatif");
        fallback();
      }
    } finally {
      setPrinting(false);
    }
  };

  const openInvoiceWindow = (asPdf) => {
    if (!sale) return;
    const win = window.open("", "_blank", "width=760,height=900");
    if (!win) {
      toast.error("Pop-up diblokir browser. Izinkan pop-up untuk mencetak / unduh PDF.");
      return;
    }
    win.document.open();
    win.document.write(buildStandardInvoiceHTML(sale, settings, asPdf));
    win.document.close();
  };

  const sendToWhatsappNumber = (rawPhone, withPdf = false) => {
    if (!sale) return;
    const clean = String(rawPhone || "").replace(/\D/g, "");
    if (clean.length < 9) {
      toast.warning("Masukkan nomor WhatsApp pelanggan yang valid (minimal 9 angka).");
      waInputRef.current?.focus();
      return;
    }
    const saleWithPhone = { ...sale, noHp: clean };
    if (withPdf) {
      openInvoiceWindow(true);
      toast.info("Simpan file PDF-nya lalu lampirkan di chat WhatsApp yang terbuka.");
    }
    window.open(waLink(clean, whatsappText(saleWithPhone, settings)), "_blank");
    setWaPromptOpen(false);
  };

  const triggerWhatsappFlow = (withPdf = false) => {
    if (!sale) return;
    const existing = String(waPhoneInput || sale.noHp || "").replace(/\D/g, "");
    if (existing.length >= 9) {
      sendToWhatsappNumber(existing, withPdf);
    } else {
      setAttachPdfWithWa(withPdf);
      setWaPromptOpen(true);
      setTimeout(() => waInputRef.current?.focus(), 60);
    }
  };

  const actionRef = useRef({
    printBT,
    openInvoiceWindow,
    triggerWhatsappFlow,
    finish: onNew || onClose,
    isOpen,
  });
  actionRef.current = {
    printBT,
    openInvoiceWindow,
    triggerWhatsappFlow,
    finish: onNew || onClose,
    isOpen,
  };

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e) => {
      const tag = (e.target?.tagName || "").toLowerCase();
      const isInput = tag === "input" || tag === "textarea";
      if (isInput) return;

      const key = e.key.toLowerCase();
      if (key === "p") {
        e.preventDefault();
        actionRef.current.printBT();
      } else if (key === "d") {
        e.preventDefault();
        actionRef.current.openInvoiceWindow(true);
      } else if (key === "a") {
        e.preventDefault();
        actionRef.current.openInvoiceWindow(false);
      } else if (key === "w") {
        e.preventDefault();
        actionRef.current.triggerWhatsappFlow(false);
        } else if (key === "s") {
        e.preventDefault();
        actionRef.current.triggerWhatsappFlow(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen]);

  if (!sale) return null;
  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent
        data-testid="receipt-modal"
        className="max-h-[94vh] overflow-y-auto rounded-3xl bg-slate-50 sm:max-w-md"
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-extrabold text-slate-900">
            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
            <span>Struk &amp; Nota Pembayaran</span>
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-500">
            No. Transaksi{" "}
            <span className="font-mono-code font-bold text-slate-700">{sale.idTransaksi}</span>
            {onNew || onClose ? " berhasil dicatat." : ""}
          </DialogDescription>
        </DialogHeader>

        <div className="mx-auto w-full max-w-[300px] overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm">
          <pre
            data-testid="receipt-preview"
            className="print-receipt receipt-paper whitespace-pre-wrap break-words px-4 py-4 font-mono-code text-[11px] leading-relaxed text-slate-800"
          >
            {receiptText(sale, settings)}
          </pre>
          <div className="h-2 border-t border-dashed border-slate-200 bg-[radial-gradient(circle,transparent_4px,#f8fafc_4px)] bg-[length:12px_8px]" />
        </div>

        {waPromptOpen && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendToWhatsappNumber(waPhoneInput, attachPdfWithWa);
            }}
            className="space-y-2 rounded-2xl border border-emerald-200 bg-emerald-50/80 p-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-emerald-950">
                Masukkan No. WhatsApp Pelanggan
              </span>
              <button
                type="button"
                onClick={() => setWaPromptOpen(false)}
                className="rounded-lg p-1 text-emerald-800 hover:bg-emerald-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="flex gap-2">
              <Input
                ref={waInputRef}
                type="tel"
                inputMode="tel"
                placeholder="Contoh: 081234567890"
                value={waPhoneInput}
                onChange={(e) => setWaPhoneInput(e.target.value)}
                className="h-10 bg-white font-mono-code text-sm font-bold"
              />
              <Button
                type="submit"
                className="btn-press h-10 shrink-0 rounded-xl bg-[#25D366] px-4 text-xs font-extrabold text-white hover:bg-[#1fb857]"
              >
                <Send className="mr-1.5 h-3.5 w-3.5" /> Kirim
              </Button>
            </div>
            <p className="text-[11px] text-emerald-800">
              Ketik nomor HP pembeli lalu tekan <b>Enter</b> untuk langsung mengirim nota.
            </p>
          </form>
        )}

        <div className="grid gap-2 pt-1">
          <Button
            data-testid="receipt-print-bluetooth-button"
            className="btn-press h-11 rounded-xl bg-blue-600 text-sm font-extrabold text-white shadow-sm hover:bg-blue-700"
            onClick={printBT}
            disabled={printing}
          >
            <Bluetooth className="mr-2 h-4 w-4" />
            {printing ? "Menghubungkan Printer..." : "Cetak Thermal 58mm (P)"}
          </Button>

          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant="outline"
              data-testid="receipt-download-pdf-button"
              className="btn-press h-11 rounded-xl border-blue-200 bg-blue-50/60 text-xs font-extrabold text-blue-700 hover:bg-blue-100"
              onClick={() => openInvoiceWindow(true)}
            >
              <FileDown className="mr-1.5 h-4 w-4" /> Unduh PDF (D)
            </Button>
            <Button
              type="button"
              variant="outline"
              data-testid="receipt-print-standard-button"
              className="btn-press h-11 rounded-xl border-slate-200 bg-white text-xs font-extrabold text-slate-700 hover:bg-slate-100"
              onClick={() => openInvoiceWindow(false)}
            >
              <Printer className="mr-1.5 h-4 w-4" /> Print A4 (A)
            </Button>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Button
              type="button"
              data-testid="receipt-whatsapp-button"
              className="btn-press h-11 rounded-xl bg-[#25D366] text-xs font-extrabold text-white shadow-xs hover:bg-[#1fb857]"
              onClick={() => triggerWhatsappFlow(false)}
            >
              <MessageCircle className="mr-1.5 h-4 w-4" /> Kirim Nota WA (W)
            </Button>
            <Button
              type="button"
              variant="outline"
              className="btn-press h-11 rounded-xl border-emerald-300 bg-emerald-50/70 text-xs font-extrabold text-emerald-800 hover:bg-emerald-100"
              onClick={() => triggerWhatsappFlow(true)}
            >
              <FileDown className="mr-1.5 h-4 w-4 text-emerald-700" /> WA + Unduh PDF (S)
            </Button>
          </div>

          {(onNew || onClose) && (
            <Button
              data-testid="receipt-new-transaction-button"
              variant="outline"
              className="btn-press h-11 rounded-xl border-slate-300 bg-white text-sm font-extrabold text-slate-800 hover:bg-slate-100"
              onClick={onNew || onClose}
            >
              <Plus className="mr-2 h-4 w-4 text-blue-600" /> Transaksi Baru (Enter)
            </Button>
          )}

          <div className="flex justify-center gap-4 pt-1 text-xs font-semibold text-slate-500">
            <button
              type="button"
              data-testid="receipt-rawbt-button"
              className="flex items-center gap-1 hover:text-blue-600"
              onClick={() => printRawBT(escposBytes(sale, settings))}
            >
              <Smartphone className="h-3.5 w-3.5" /> RawBT Android
            </button>
            <button
              type="button"
              data-testid="receipt-browser-print-button"
              className="flex items-center gap-1 hover:text-blue-600"
              onClick={() => window.print()}
            >
              <Printer className="h-3.5 w-3.5" /> Print Browser
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
