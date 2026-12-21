const same = (a, b) => String(a).trim() === String(b).trim();

// Mutates and returns d ({produk, penjualan, kasbon, pembelian, keuangan}); mirrors the Apps Script logic.
export const applyAction = (d, action, data) => {
  if (action === "saveProduct") {
    const i = d.produk.findIndex((p) => same(p.barcode, data.barcode));
    if (i >= 0) d.produk[i] = data; else d.produk.push(data);
  } else if (action === "deleteProduct") {
    d.produk = d.produk.filter((p) => !same(p.barcode, data.barcode));
  } else if (action === "createSale") {
    data.items.forEach((it) => {
      const p = d.produk.find((x) => same(x.barcode, it.barcode));
      if (p) p.stok = Number(p.stok) - it.qty;
    });
    d.penjualan.push(data);
    if (data.metodeBayar === "Kasbon") {
      d.kasbon.push({
        idKasbon: data.idKasbon, idTransaksi: data.idTransaksi, tanggal: data.tanggal, namaPelanggan: data.namaPelanggan,
        noHp: data.noHp, totalHutang: data.total, dibayar: data.dp, sisaHutang: data.sisaKasbon,
        status: data.sisaKasbon <= 0 ? "Lunas" : "Belum Lunas",
        jatuhTempo: data.jatuhTempo || "",
        riwayatBayar: data.dp > 0 ? [{ tanggal: data.tanggal, jumlah: data.dp, ket: "DP" }] : [],
      });
    }
  } else if (action === "voidSale") {
    const targetSale = (d.penjualan || []).find((s) => same(s.idTransaksi, data.idTransaksi));
    if (targetSale) {
      (targetSale.items || []).forEach((it) => {
        const p = d.produk.find((x) => same(x.barcode, it.barcode));
        if (p) p.stok = Number(p.stok) + (Number(it.qty) || 0);
      });
      d.penjualan = (d.penjualan || []).filter((s) => !same(s.idTransaksi, data.idTransaksi));
      d.kasbon = (d.kasbon || []).filter((k) => !same(k.idTransaksi, data.idTransaksi));
    }
  } else if (action === "createPurchase") {
    data.items.forEach((it) => {
      const p = d.produk.find((x) => same(x.barcode, it.barcode));
      if (!p) return;
      p.stok = Number(p.stok) + Number(it.qty);
      if (data.updateModal && Number(it.hargaBeli) > 0) p.hargaModal = Number(it.hargaBeli);
    });
    d.pembelian = [...(d.pembelian || []), data];
  } else if (action === "payKasbon") {
    const k = d.kasbon.find((x) => x.idKasbon === data.idKasbon);
    if (!k) throw new Error("Data kasbon tidak ditemukan");
    k.dibayar = Number(k.dibayar) + Number(data.jumlahBayar);
    k.sisaHutang = Math.max(0, Number(k.totalHutang) - k.dibayar);
    k.status = k.sisaHutang <= 0 ? "Lunas" : "Belum Lunas";
    k.riwayatBayar = [...(Array.isArray(k.riwayatBayar) ? k.riwayatBayar : []), { tanggal: new Date().toISOString(), jumlah: Number(data.jumlahBayar) }];
  } else if (action === "createFinance") {
    d.keuangan = [data, ...(d.keuangan || [])];
  } else if (action === "deleteFinance") {
    d.keuangan = (d.keuangan || []).filter((x) => x.id !== data.id);
  }
  return d;
};
