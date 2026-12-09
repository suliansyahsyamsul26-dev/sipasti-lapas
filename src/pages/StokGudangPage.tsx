import { FormEvent, useEffect, useState } from 'react';
import { Search, ArrowDownToLine, SlidersHorizontal, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { BarangStok } from '../types/database';

export function StokGudangPage() {
  const { profile } = useAuth();
  const canManage = profile?.peran === 'PETUGAS_GUDANG' || profile?.peran === 'ADMIN';

  const [items, setItems] = useState<BarangStok[]>([]);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('SEMUA');

  // Modal Edit Stok Awal / Minimum
  const [editItem, setEditItem] = useState<BarangStok | null>(null);
  const [stokAwal, setStokAwal] = useState('');
  const [stokMin, setStokMin] = useState('');

  // Modal Barang Masuk
  const [masukItem, setMasukItem] = useState<BarangStok | null>(null);
  const [qtyMasuk, setQtyMasuk] = useState('1');
  const [pemasok, setPemasok] = useState('');
  const [noBukti, setNoBukti] = useState('');

  async function loadStok() {
    const { data } = await supabase
      .from('v_master_barang_stok')
      .select('*')
      .order('kode_barang');
    setItems((data as BarangStok[]) ?? []);
  }

  useEffect(() => {
    loadStok();
  }, []);

  const filtered = items.filter((b) => {
    if (statusFilter !== 'SEMUA' && b.status_stok !== statusFilter) return false;
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (
      b.nama_barang.toLowerCase().includes(q) ||
      b.kode_barang.toLowerCase().includes(q) ||
      b.kategori.toLowerCase().includes(q)
    );
  });

  async function saveStokSetting(e: FormEvent) {
    e.preventDefault();
    if (!editItem) return;
    await supabase
      .from('master_barang')
      .update({
        stok_awal: stokAwal === '' ? null : Number(stokAwal),
        stok_minimum: stokMin === '' ? null : Number(stokMin),
        updated_at: new Date().toISOString(),
      })
      .eq('kode_barang', editItem.kode_barang);
    setEditItem(null);
    loadStok();
  }

  async function saveBarangMasuk(e: FormEvent) {
    e.preventDefault();
    if (!masukItem || !profile) return;
    await supabase.from('barang_masuk').insert({
      kode_barang: masukItem.kode_barang,
      jumlah_masuk: Number(qtyMasuk),
      sumber_pemasok: pemasok.trim() || null,
      no_bukti: noBukti.trim() || null,
      penerima_id: profile.id,
      nama_penerima: profile.nama_pegawai,
    });
    setMasukItem(null);
    setQtyMasuk('1');
    setPemasok('');
    setNoBukti('');
    loadStok();
  }

  const badgeStyle: Record<string, string> = {
    TERSEDIA: 'bg-[#C6F432] text-[#1B3B32]',
    MENIPIS: 'bg-amber-100 text-amber-800',
    HABIS: 'bg-rose-100 text-rose-700',
    'ISI STOK AWAL': 'bg-[#E7EFEA] text-[#1B3B32]/70',
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-extrabold text-[#1B3B32]">Stok & Gudang</h2>
        <p className="text-xs text-[#1B3B32]/55">
          Stok akhir dihitung otomatis: Stok Awal + Total Masuk − Total Keluar.
        </p>
      </div>

      {/* Filter & Pencarian */}
      <div className="card-soft flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 items-center gap-3 rounded-2xl bg-[#F6F8F7] px-4 py-3">
          <Search className="h-4 w-4 text-[#1B3B32]/45" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari kode atau nama barang..."
            className="w-full bg-transparent text-sm outline-none"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {['SEMUA', 'TERSEDIA', 'MENIPIS', 'HABIS', 'ISI STOK AWAL'].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`rounded-full px-3.5 py-2 text-[11px] font-bold ${
                statusFilter === st
                  ? 'bg-[#1B3B32] text-[#C6F432]'
                  : 'bg-[#F6F8F7] text-[#1B3B32]/70'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Daftar Soft Rows tanpa garis */}
      <div className="space-y-2.5">
        {filtered.map((b) => (
          <div
            key={b.kode_barang}
            className="card-soft flex flex-wrap items-center justify-between gap-4 p-4 sm:px-6"
          >
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-[#1B3B32]/45">{b.kode_barang}</span>
                <span className="text-sm font-bold text-[#1B3B32]">{b.nama_barang}</span>
                <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${badgeStyle[b.status_stok]}`}>
                  {b.status_stok}
                </span>
              </div>
              <p className="mt-1 text-xs text-[#1B3B32]/55">
                {b.kategori} • Awal: {b.stok_awal ?? '—'} • Masuk: +{b.total_masuk} • Keluar: −
                {b.total_keluar} • Min: {b.stok_minimum ?? '—'}
              </p>
            </div>

            <div className="flex items-center gap-3">
              <div className="rounded-2xl bg-[#F6F8F7] px-4 py-2 text-right">
                <p className="text-[10px] font-semibold text-[#1B3B32]/50">Stok Akhir</p>
                <p className="text-base font-extrabold text-[#1B3B32]">
                  {b.stok_akhir === null ? '—' : `${b.stok_akhir} ${b.satuan}`}
                </p>
              </div>

              {canManage && (
                <div className="flex gap-1.5">
                  <button
                    onClick={() => {
                      setEditItem(b);
                      setStokAwal(b.stok_awal?.toString() ?? '');
                      setStokMin(b.stok_minimum?.toString() ?? '');
                    }}
                    title="Atur Stok Awal & Minimum"
                    className="rounded-2xl bg-[#F6F8F7] p-3 text-[#1B3B32] hover:bg-[#E5EFEA]"
                  >
                    <SlidersHorizontal className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => setMasukItem(b)}
                    title="Catat Barang Masuk"
                    className="rounded-2xl bg-[#C6F432] p-3 text-[#1B3B32] hover:bg-[#B6E424]"
                  >
                    <ArrowDownToLine className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Modal Atur Stok Awal & Minimum */}
      {editItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form onSubmit={saveStokSetting} className="w-full max-w-md space-y-4 rounded-3xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#1B3B32]">Atur Stok Awal & Minimum</h3>
              <button type="button" onClick={() => setEditItem(null)}><X className="h-4 w-4" /></button>
            </div>
            <p className="text-xs text-[#1B3B32]/65">
              {editItem.kode_barang} — <strong>{editItem.nama_barang}</strong> ({editItem.satuan})
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-bold">Stok Awal Fisik</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={stokAwal}
                  onChange={(e) => setStokAwal(e.target.value)}
                  className="w-full rounded-2xl bg-[#F6F8F7] px-4 py-3 text-sm font-bold outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold">Batas Stok Minimum</label>
                <input
                  type="number"
                  min={0}
                  value={stokMin}
                  onChange={(e) => setStokMin(e.target.value)}
                  className="w-full rounded-2xl bg-[#F6F8F7] px-4 py-3 text-sm font-bold outline-none"
                />
              </div>
            </div>
            <button className="w-full rounded-2xl bg-[#1B3B32] py-3 text-sm font-bold text-[#C6F432]">
              Simpan Pengaturan Stok
            </button>
          </form>
        </div>
      )}

      {/* Modal Input Barang Masuk */}
      {masukItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form onSubmit={saveBarangMasuk} className="w-full max-w-md space-y-4 rounded-3xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#1B3B32]">Catat Barang Masuk</h3>
              <button type="button" onClick={() => setMasukItem(null)}><X className="h-4 w-4" /></button>
            </div>
            <p className="text-xs text-[#1B3B32]/65">
              {masukItem.kode_barang} — <strong>{masukItem.nama_barang}</strong> ({masukItem.satuan})
            </p>
            <div className="space-y-3">
              <input
                type="number"
                min={1}
                required
                value={qtyMasuk}
                onChange={(e) => setQtyMasuk(e.target.value)}
                placeholder="Jumlah masuk"
                className="w-full rounded-2xl bg-[#F6F8F7] px-4 py-3 text-sm font-bold outline-none"
              />
              <input
                value={pemasok}
                onChange={(e) => setPemasok(e.target.value)}
                placeholder="Sumber / Pemasok (opsional)"
                className="w-full rounded-2xl bg-[#F6F8F7] px-4 py-3 text-sm outline-none"
              />
              <input
                value={noBukti}
                onChange={(e) => setNoBukti(e.target.value)}
                placeholder="Nomor Bukti / Faktur (opsional)"
                className="w-full rounded-2xl bg-[#F6F8F7] px-4 py-3 text-sm outline-none"
              />
            </div>
            <button className="w-full rounded-2xl bg-[#C6F432] py-3 text-sm font-extrabold text-[#1B3B32]">
              Tambah ke Stok Gudang
            </button>
          </form>
        </div>
      )}
    </div>
  );
}