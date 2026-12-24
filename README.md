# KasirKu Pro
Aplikasi kasir dan stok (React), sinkron lewat Google Apps Script.

## Struktur
- `src/pages` : halaman (Kasir, Produk, Kasbon, Keuangan)
- `src/components` : bagian tampilan
- `src/lib` : logika (server, tanggal, PIN, struk)
- `src/context/DataContext.js` : data bersama dan antrean offline

## Rilis
1. Naikkan versi di `package.json`, `src/lib/appVersion.js`, `public/version.json`.
2. Web: merge ke `main` (Vercel otomatis).
3. APK/EXE: tab Actions, lalu Run workflow. APK butuh secret `ANDROID_KEYSTORE_BASE64` dan `ANDROID_KEYSTORE_PASSWORD`.
