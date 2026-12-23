export const KATEGORI = [
  "Oli & Pelumas",
  "Filter (Oli, Udara, Kabin, Solar)",
  "Sistem Rem (Kampas, Piringan, Minyak Rem)",
  "Kaki-Kaki & Suspensi",
  "Mesin & Pengapian (Busi, Belt, Koil)",
  "Sistem Pendingin (Radiator, Coolant, Selang)",
  "Kelistrikan, Aki & Lampu",
  "Aksesoris & Wiper",
  "Baut, Mur & Perlengkapan Bengkel",
  "Lainnya",
];

export const TIPE_MOBIL = ["Universal", "Avanza", "Xenia", "Innova", "L300", "Rush", "Terios", "Ertiga", "Xpander", "Brio", "Calya", "Sigra", "Ayla", "Agya", "Fortuner", "Pajero", "Grand Max", "Carry"];

export const tipeList = (s) => String(s || "").split(",").map((x) => x.trim()).filter(Boolean);

export const cocokMobil = (p, mobil) => mobil === "Semua" || tipeList(p.tipeMobil).some((t) => t.toLowerCase() === mobil.toLowerCase() || t.toLowerCase() === "universal");

export const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();

export const priceOf = (p, mode) => (mode === "Bengkel" && Number(p.hargaBengkel) > 0 ? Number(p.hargaBengkel) : Number(p.hargaUmum ?? p.hargaJual));

export const custKey = (n) => String(n || "").trim().toLowerCase();

export const phoneKey = (hp) => {
  const n = waNumber(hp);
  return n.length >= 9 ? n : "";
};

export const todayISO = () => new Date().toLocaleDateString("sv-SE");
// Ubah waktu apa pun menjadi tanggal setempat (WIB dsb), format YYYY-MM-DD.
export const localDate = (t) => {
  const s = String(t || "");
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const d = new Date(s);
  return !s || isNaN(d) ? s.slice(0, 10) : d.toLocaleDateString("sv-SE");
};
export const addDaysISO = (days) => new Date(Date.now() + days * 864e5).toLocaleDateString("sv-SE");
export const tglID = (d) => (d ? new Date(d).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" }) : "-");
export const daysUntil = (d) => Math.round((new Date(String(d).slice(0, 10)) - new Date(todayISO())) / 864e5);

export const rupiah = (n) => "Rp" + Math.round(Number(n) || 0).toLocaleString("id-ID");

export const tanggalID = (d) => {
  const dt = new Date(d);
  if (isNaN(dt)) return String(d || "-");
  // Data yang hanya berisi tanggal tidak punya jam, jadi jam tidak ditampilkan.
  if (/^\d{4}-\d{2}-\d{2}$/.test(String(d))) return tglID(d);
  return dt.toLocaleString("id-ID", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
};

export const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

export const waNumber = (hp) => {
  let n = String(hp || "").replace(/\D/g, "");
  if (n.startsWith("0")) n = "62" + n.slice(1);
  return n;
};

export const waLink = (hp, text) => `https://wa.me/${waNumber(hp)}?text=${encodeURIComponent(text)}`;
