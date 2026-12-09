export type Peran = 'PEMOHON' | 'KEPALA_RUANGAN' | 'PETUGAS_GUDANG' | 'ADMIN';
export type StatusStok = 'ISI STOK AWAL' | 'HABIS' | 'MENIPIS' | 'TERSEDIA';
export type StatusKepala = 'Menunggu' | 'Disetujui' | 'Ditolak';
export type StatusGudang = 'Belum Diproses' | 'Diproses' | 'Selesai';

export interface PenggunaProfile {
  id: string;
  auth_id: string | null;
  nama_pegawai: string;
  kode_ruangan: string | null;
  peran: Peran;
  email: string;
  status: 'Aktif' | 'Nonaktif';
  master_ruangan?: { nama_ruangan: string } | null;
}

export interface BarangStok {
  kode_barang: string;
  nama_barang: string;
  kategori: 'ATK' | 'Perlengkapan' | 'Kebersihan' | 'Kesehatan';
  satuan: string;
  spesifikasi: string | null;
  stok_awal: number | null;
  stok_minimum: number | null;
  total_masuk: number;
  total_keluar: number;
  stok_akhir: number | null;
  status_stok: StatusStok;
  sumber_daftar: string | null;
  updated_at: string;
}

export interface DashboardKPI {
  jumlah_jenis_barang: number;
  barang_belum_diisi_stok_awal: number;
  barang_menipis: number;
  barang_habis: number;
  permintaan_menunggu_persetujuan: number;
  permintaan_disetujui: number;
  permintaan_ditolak: number;
  permintaan_belum_diproses_gudang: number;
}

export interface PermintaanHeader {
  id: string;
  no_permintaan: string;
  tanggal_pengajuan: string;
  kode_ruangan: string;
  pemohon_id: string;
  nama_pemohon: string;
  status_kepala_ruangan: StatusKepala;
  nama_kepala_ruangan: string | null;
  tanggal_persetujuan: string | null;
  status_gudang: StatusGudang;
  nama_petugas_gudang: string | null;
  tanggal_selesai: string | null;
  catatan: string | null;
  master_ruangan?: { nama_ruangan: string } | null;
}

export interface DetailPermintaanItem {
  id: string;
  permintaan_id: string;
  kode_barang: string;
  jumlah_diminta: number;
  jumlah_disetujui: number | null;
  jumlah_diserahkan: number;
  catatan: string | null;
  master_barang?: { nama_barang: string; satuan: string; kategori: string } | null;
}

export interface BarangKeluarRecord {
  id: string;
  no_transaksi: string;
  tanggal_serah_terima: string;
  kode_barang: string;
  jumlah_keluar: number;
  diserahkan_oleh: string;
  diterima_oleh: string;
  ttd_penerima_url: string;
  foto_bukti_url: string;
  keterangan: string | null;
}

export interface NotifikasiItem {
  id: string;
  penerima_id: string;
  permintaan_id: string | null;
  judul: string;
  pesan: string;
  link_path: string | null;
  tipe: 'PERMINTAAN_BARU' | 'DISETUJUI' | 'DITOLAK' | 'SELESAI' | 'STOK_MENIPIS' | 'STOK_HABIS';
  sudah_dibaca: boolean;
  created_at: string;
}