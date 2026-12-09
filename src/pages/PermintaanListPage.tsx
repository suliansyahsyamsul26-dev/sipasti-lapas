import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PlusCircle, ChevronRight } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { PermintaanHeader } from '../types/database';
import { formatTanggal } from '../lib/imageUtils';

export function PermintaanListPage() {
  const { profile } = useAuth();
  const [rows, setRows] = useState<PermintaanHeader[]>([]);
  const [filter, setFilter] = useState<'SEMUA' | 'MENUNGGU' | 'GUDANG' | 'SELESAI'>('SEMUA');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase
      .from('permintaan')
      .select('*, master_ruangan(nama_ruangan)')
      .order('tanggal_pengajuan', { ascending: false })
      .then(({ data }) => {
        setRows((data as unknown as PermintaanHeader[]) ?? []);
        setLoading(false);
      });
  }, []);

  const filtered = rows.filter((r) => {
    if (filter === 'MENUNGGU') return r.status_kepala_ruangan === 'Menunggu';
    if (filter === 'GUDANG')
      return r.status_kepala_ruangan === 'Disetujui' && r.status_gudang !== 'Selesai';
    if (filter === 'SELESAI') return r.status_gudang === 'Selesai';
    return true;
  });

  const tabs = [
    { key: 'SEMUA', label: 'Semua' },
    { key: 'MENUNGGU', label: 'Menunggu Kepala Ruangan' },
    { key: 'GUDANG', label: 'Siap Diproses Gudang' },
    { key: 'SELESAI', label: 'Selesai Diserahkan' },
  ] as const;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-[#1B3B32]">Daftar Permintaan</h2>
          <p className="text-xs text-[#1B3B32]/55">
            Klik permintaan untuk melihat rincian, menyetujui, atau melakukan serah terima.
          </p>
        </div>
        {profile?.kode_ruangan && (
          <Link
            to="/permintaan/baru"
            className="inline-flex items-center gap-2 rounded-2xl bg-[#C6F432] px-5 py-3 text-sm font-bold text-[#1B3B32] hover:bg-[#B6E424]"
          >
            <PlusCircle className="h-4 w-4" /> Buat Permintaan
          </Link>
        )}
      </div>

      {/* Pill Filter tanpa garis */}
      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setFilter(t.key)}
            className={`rounded-full px-4 py-2 text-xs font-bold transition ${
              filter === t.key
                ? 'bg-[#1B3B32] text-[#C6F432]'
                : 'bg-white text-[#1B3B32]/70 hover:bg-[#EBF2EE]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Daftar Soft Cards */}
      <div className="space-y-3">
        {loading ? (
          <div className="card-soft p-10 text-center text-sm text-[#1B3B32]/50">Memuat data...</div>
        ) : filtered.length === 0 ? (
          <div className="card-soft p-10 text-center text-sm text-[#1B3B32]/50">
            Tidak ada permintaan pada kategori ini.
          </div>
        ) : (
          filtered.map((item) => (
            <Link
              key={item.id}
              to={`/permintaan/${item.id}`}
              className="card-soft flex flex-wrap items-center justify-between gap-4 p-5 transition hover:-translate-y-0.5 hover:shadow-md"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2.5">
                  <span className="text-base font-extrabold text-[#1B3B32]">
                    {item.no_permintaan}
                  </span>
                  <span className="rounded-full bg-[#F6F8F7] px-3 py-0.5 text-[11px] font-semibold text-[#1B3B32]/75">
                    {item.master_ruangan?.nama_ruangan}
                  </span>
                </div>
                <p className="text-xs text-[#1B3B32]/60">
                  Pemohon: <strong>{item.nama_pemohon}</strong> • {formatTanggal(item.tanggal_pengajuan)}
                </p>
              </div>

              <div className="flex items-center gap-2.5">
                <span
                  className={`rounded-full px-3.5 py-1.5 text-xs font-bold ${
                    item.status_kepala_ruangan === 'Disetujui'
                      ? 'bg-[#C6F432] text-[#1B3B32]'
                      : item.status_kepala_ruangan === 'Ditolak'
                      ? 'bg-rose-100 text-rose-700'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  Karu: {item.status_kepala_ruangan}
                </span>

                {item.status_kepala_ruangan === 'Disetujui' && (
                  <span
                    className={`rounded-full px-3.5 py-1.5 text-xs font-bold ${
                      item.status_gudang === 'Selesai'
                        ? 'bg-[#1B3B32] text-white'
                        : 'bg-[#E7EFEA] text-[#1B3B32]'
                    }`}
                  >
                    Gudang: {item.status_gudang}
                  </span>
                )}

                <ChevronRight className="h-4 w-4 text-[#1B3B32]/40" />
              </div>
            </Link>
          ))
        )}
      </div>
    </div>
  );
}