import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  PlusCircle,
  ArrowUpRight,
  AlertTriangle,
  PackageCheck,
  Clock,
  CheckCircle2,
  XCircle,
  Truck,
  RotateCcw,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { DashboardKPI, PermintaanHeader } from '../types/database';
import { formatTanggal } from '../lib/imageUtils';

export function DashboardPage() {
  const { profile } = useAuth();
  const [kpi, setKpi] = useState<DashboardKPI | null>(null);
  const [recent, setRecent] = useState<PermintaanHeader[]>([]);
  const [resetting, setResetting] = useState(false);

  const loadDashboard = useCallback(async () => {
    const [kpiRes, recentRes] = await Promise.all([
      supabase.from('v_dashboard_sipasti').select('*').single(),
      supabase
        .from('permintaan')
        .select('*, master_ruangan(nama_ruangan)')
        .order('tanggal_pengajuan', { ascending: false })
        .limit(5),
    ]);

    if (kpiRes.data) setKpi(kpiRes.data as DashboardKPI);
    if (recentRes.data) setRecent((recentRes.data as unknown as PermintaanHeader[]) ?? []);
  }, []);

  useEffect(() => {
    loadDashboard();

    // Update otomatis setiap kali ada perubahan permintaan, barang masuk/keluar, atau stok
    const channel = supabase
      .channel('dashboard-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'permintaan' }, loadDashboard)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'barang_masuk' }, loadDashboard)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'barang_keluar' }, loadDashboard)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'master_barang' }, loadDashboard)
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [loadDashboard]);

  async function handleResetUjiCoba() {
    const konfirmasi = window.prompt(
      'Semua data permintaan, barang masuk/keluar, dan notifikasi akan dihapus bersih (Master Barang & Ruangan tetap aman).\n\nKetik RESET untuk melanjutkan:'
    );
    if (konfirmasi !== 'RESET') return;

    const resetStok = window.confirm(
      'Apakah Anda juga ingin mengosongkan kembali Stok Awal & Stok Minimum semua barang?\n\nOK = Kosongkan stok awal\nCancel = Pertahankan stok awal saat ini'
    );

    setResetting(true);
    const { error } = await supabase.rpc('reset_data_transaksi', {
      p_reset_stok_awal: resetStok,
    });
    setResetting(false);

    if (error) {
      window.alert(`Gagal mereset: ${error.message}`);
      return;
    }
    await loadDashboard();
    window.alert('Data transaksi & notifikasi berhasil dibersihkan.');
  }

  const totalBarang = kpi?.jumlah_jenis_barang || 1;
  const tersedia = Math.max(
    0,
    (kpi?.jumlah_jenis_barang ?? 0) -
      (kpi?.barang_belum_diisi_stok_awal ?? 0) -
      (kpi?.barang_menipis ?? 0) -
      (kpi?.barang_habis ?? 0)
  );

  const chartBars = [
    { label: 'Tersedia', value: tersedia, color: 'bg-[#C6F432]' },
    { label: 'Menipis', value: kpi?.barang_menipis ?? 0, color: 'bg-amber-400' },
    { label: 'Habis', value: kpi?.barang_habis ?? 0, color: 'bg-rose-400' },
    { label: 'Belum Isi Stok', value: kpi?.barang_belum_diisi_stok_awal ?? 0, color: 'bg-[#1B3B32]/25' },
  ];

  return (
    <div className="space-y-6">
      {/* Hero Ringkasan Gelap */}
      <section className="rounded-[2rem] bg-[#1B3B32] p-6 text-white sm:p-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-semibold tracking-wider text-[#C6F432] uppercase">
              Ringkasan Persediaan & Alur Permintaan
            </p>
            <h2 className="mt-1 text-2xl font-extrabold sm:text-3xl">Dashboard SIPASTI LAPAS</h2>
          </div>

          <div className="flex flex-wrap gap-2.5">
            {profile?.kode_ruangan && (
              <Link
                to="/permintaan/baru"
                className="inline-flex items-center gap-2 rounded-2xl bg-[#C6F432] px-5 py-3 text-sm font-bold text-[#1B3B32] transition hover:bg-[#B6E424]"
              >
                <PlusCircle className="h-4 w-4" /> Ajukan Barang
              </Link>
            )}
            <Link
              to="/permintaan"
              className="inline-flex items-center gap-2 rounded-2xl bg-[#264B41] px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/15"
            >
              Lihat Permintaan <ArrowUpRight className="h-4 w-4" />
            </Link>
            {profile?.peran === 'ADMIN' && (
              <button
                type="button"
                disabled={resetting}
                onClick={handleResetUjiCoba}
                title="Bersihkan seluruh data transaksi uji coba"
                className="inline-flex items-center gap-2 rounded-2xl bg-white/10 px-4 py-3 text-xs font-semibold text-white/85 transition hover:bg-rose-500/80 hover:text-white disabled:opacity-50"
              >
                <RotateCcw className="h-4 w-4" />
                {resetting ? 'Mereset...' : 'Reset Transaksi'}
              </button>
            )}
          </div>
        </div>

        {/* 4 Indikator Stok */}
        <div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl bg-[#264B41] p-4">
            <PackageCheck className="h-5 w-5 text-[#C6F432]" />
            <p className="mt-3 text-3xl font-extrabold">{kpi?.jumlah_jenis_barang ?? 0}</p>
            <p className="mt-1 text-xs text-white/70">Total Jenis Barang</p>
          </div>
          <div className="rounded-2xl bg-[#264B41] p-4">
            <Clock className="h-5 w-5 text-white/70" />
            <p className="mt-3 text-3xl font-extrabold">{kpi?.barang_belum_diisi_stok_awal ?? 0}</p>
            <p className="mt-1 text-xs text-white/70">Belum Isi Stok Awal</p>
          </div>
          <div className="rounded-2xl bg-[#264B41] p-4">
            <AlertTriangle className="h-5 w-5 text-amber-300" />
            <p className="mt-3 text-3xl font-extrabold">{kpi?.barang_menipis ?? 0}</p>
            <p className="mt-1 text-xs text-white/70">Barang Menipis</p>
          </div>
          <div className="rounded-2xl bg-[#264B41] p-4">
            <XCircle className="h-5 w-5 text-rose-300" />
            <p className="mt-3 text-3xl font-extrabold">{kpi?.barang_habis ?? 0}</p>
            <p className="mt-1 text-xs text-white/70">Barang Habis</p>
          </div>
        </div>
      </section>

      {/* 4 Indikator Permintaan */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="card-soft p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#1B3B32]/60">Menunggu Persetujuan</span>
            <Clock className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-3 text-3xl font-extrabold text-[#1B3B32]">
            {kpi?.permintaan_menunggu_persetujuan ?? 0}
          </p>
        </div>
        <div className="card-soft p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#1B3B32]/60">Permintaan Disetujui</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-3 text-3xl font-extrabold text-[#1B3B32]">
            {kpi?.permintaan_disetujui ?? 0}
          </p>
        </div>
        <div className="card-soft p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#1B3B32]/60">Belum Diproses Gudang</span>
            <Truck className="h-4 w-4 text-[#1B3B32]" />
          </div>
          <p className="mt-3 text-3xl font-extrabold text-[#1B3B32]">
            {kpi?.permintaan_belum_diproses_gudang ?? 0}
          </p>
        </div>
        <div className="card-soft p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#1B3B32]/60">Permintaan Ditolak</span>
            <XCircle className="h-4 w-4 text-rose-500" />
          </div>
          <p className="mt-3 text-3xl font-extrabold text-[#1B3B32]">
            {kpi?.permintaan_ditolak ?? 0}
          </p>
        </div>
      </section>

      {/* Grafik Minimalis & Aktivitas Terbaru */}
      <div className="grid gap-6 lg:grid-cols-5">
        <section className="card-soft p-6 lg:col-span-2">
          <h3 className="text-base font-bold text-[#1B3B32]">Proporsi Status Stok</h3>
          <p className="text-xs text-[#1B3B32]/55">Pembaruan otomatis dari kartu stok gudang</p>

          <div className="mt-6 flex h-44 items-end gap-4">
            {chartBars.map((bar) => {
              const heightPct = Math.max(8, Math.round((bar.value / totalBarang) * 100));
              return (
                <div key={bar.label} className="flex flex-1 flex-col items-center gap-2">
                  <span className="text-xs font-bold text-[#1B3B32]">{bar.value}</span>
                  <div className="flex h-32 w-full items-end rounded-2xl bg-[#F6F8F7] p-1.5">
                    <div
                      style={{ height: `${heightPct}%` }}
                      className={`w-full rounded-xl transition-all duration-500 ${bar.color}`}
                    />
                  </div>
                  <span className="text-center text-[11px] font-medium text-[#1B3B32]/60">
                    {bar.label}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        <section className="card-soft p-6 lg:col-span-3">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-base font-bold text-[#1B3B32]">Permintaan Terbaru</h3>
            <Link to="/permintaan" className="text-xs font-bold text-[#1B3B32]/65 hover:text-[#1B3B32]">
              Semua →
            </Link>
          </div>

          <div className="space-y-2.5">
            {recent.length === 0 ? (
              <p className="py-10 text-center text-sm text-[#1B3B32]/45">
                Belum ada permintaan yang masuk.
              </p>
            ) : (
              recent.map((r) => (
                <Link
                  key={r.id}
                  to={`/permintaan/${r.id}`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#F6F8F7] p-4 transition hover:bg-[#EBF2EE]"
                >
                  <div>
                    <p className="text-sm font-bold text-[#1B3B32]">{r.no_permintaan}</p>
                    <p className="text-xs text-[#1B3B32]/60">
                      {r.master_ruangan?.nama_ruangan} • {r.nama_pemohon}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full px-3 py-1 text-[11px] font-bold ${
                        r.status_kepala_ruangan === 'Disetujui'
                          ? 'bg-[#C6F432] text-[#1B3B32]'
                          : r.status_kepala_ruangan === 'Ditolak'
                          ? 'bg-rose-100 text-rose-700'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {r.status_kepala_ruangan}
                    </span>
                    <span className="text-[11px] text-[#1B3B32]/45">
                      {formatTanggal(r.tanggal_pengajuan)}
                    </span>
                  </div>
                </Link>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}