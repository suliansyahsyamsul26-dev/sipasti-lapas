import { useEffect, useRef, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  XCircle,
  Camera,
  Check,
  ShieldCheck,
  PackageCheck,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import {
  BarangKeluarRecord,
  DetailPermintaanItem,
  PermintaanHeader,
} from '../types/database';
import { SignaturePad } from '../components/SignaturePad';
import { compressImageToJpeg, formatTanggal } from '../lib/imageUtils';

export function DetailPermintaanPage() {
  const { id } = useParams<{ id: string }>();
  const { profile } = useAuth();

  const [header, setHeader] = useState<PermintaanHeader | null>(null);
  const [items, setItems] = useState<DetailPermintaanItem[]>([]);
  const [keluar, setKeluar] = useState<BarangKeluarRecord[]>([]);
  const [proofUrls, setProofUrls] = useState<{ ttd: string; foto: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // State Approval Kepala Ruangan
  const [approvedQty, setApprovedQty] = useState<Record<string, number>>({});
  const [catatanKaru, setCatatanKaru] = useState('');

  // State Serah Terima Gudang (Validasi Ketat)
  const [deliveredQty, setDeliveredQty] = useState<Record<string, number>>({});
  const [diterimaOleh, setDiterimaOleh] = useState('');
  const [keteranganGudang, setKeteranganGudang] = useState('');
  const [hasSignature, setHasSignature] = useState(false);
  const getSigBlobRef = useRef<() => Promise<Blob | null>>(async () => null);
  const [fotoFile, setFotoFile] = useState<File | null>(null);
  const [fotoPreview, setFotoPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function loadAll() {
    if (!id) return;
    setLoading(true);

    const [{ data: hData }, { data: dData }, { data: kData }] = await Promise.all([
      supabase
        .from('permintaan')
        .select('*, master_ruangan(nama_ruangan)')
        .eq('id', id)
        .single(),
      supabase
        .from('detail_permintaan')
        .select('*, master_barang(nama_barang, satuan, kategori)')
        .eq('permintaan_id', id),
      supabase.from('barang_keluar').select('*').eq('permintaan_id', id),
    ]);

    const parsedHeader = hData as unknown as PermintaanHeader | null;
    const parsedItems = (dData as unknown as DetailPermintaanItem[]) ?? [];
    const parsedKeluar = (kData as BarangKeluarRecord[]) ?? [];

    setHeader(parsedHeader);
    setItems(parsedItems);
    setKeluar(parsedKeluar);

    const initApp: Record<string, number> = {};
    const initDel: Record<string, number> = {};
    parsedItems.forEach((it) => {
      initApp[it.kode_barang] = it.jumlah_disetujui ?? it.jumlah_diminta;
      initDel[it.kode_barang] = it.jumlah_disetujui ?? it.jumlah_diminta;
    });
    setApprovedQty(initApp);
    setDeliveredQty(initDel);
    if (parsedHeader && !diterimaOleh) setDiterimaOleh(parsedHeader.nama_pemohon);

    if (parsedKeluar.length > 0) {
      const first = parsedKeluar[0];
      const [ttdRes, fotoRes] = await Promise.all([
        supabase.storage.from('bukti-serah-terima').createSignedUrl(first.ttd_penerima_url, 3600),
        supabase.storage.from('bukti-serah-terima').createSignedUrl(first.foto_bukti_url, 3600),
      ]);
      if (ttdRes.data?.signedUrl && fotoRes.data?.signedUrl) {
        setProofUrls({ ttd: ttdRes.data.signedUrl, foto: fotoRes.data.signedUrl });
      }
    }

    setLoading(false);
  }

  useEffect(() => {
    loadAll();
  }, [id]);

  // Hak aksi berdasarkan peran & status
  const canApprove =
    header?.status_kepala_ruangan === 'Menunggu' &&
    (profile?.peran === 'ADMIN' ||
      (profile?.peran === 'KEPALA_RUANGAN' && profile.kode_ruangan === header.kode_ruangan));

  const canHandover =
    header?.status_kepala_ruangan === 'Disetujui' &&
    header?.status_gudang !== 'Selesai' &&
    (profile?.peran === 'PETUGAS_GUDANG' || profile?.peran === 'ADMIN');

  // Strict Guard: wajib lengkap semua syarat sebelum tombol konfirmasi bisa diklik
  const hasNamaPenerima = diterimaOleh.trim().length > 0;
  const hasFoto = fotoFile !== null;
  const canSubmitHandover = hasNamaPenerima && hasSignature && hasFoto && !busy;

  async function handleDecision(keputusan: 'Disetujui' | 'Ditolak') {
    if (!header) return;
    setBusy(true);
    setMsg(null);

    const payloadItems = items.map((it) => ({
      kode_barang: it.kode_barang,
      jumlah_disetujui: Math.max(0, Number(approvedQty[it.kode_barang] ?? it.jumlah_diminta)),
    }));

    const { error } = await supabase.rpc('keputusan_kepala_ruangan', {
      p_permintaan_id: header.id,
      p_keputusan: keputusan,
      p_catatan: catatanKaru.trim() || null,
      p_items: payloadItems,
    });

    setBusy(false);
    if (error) {
      setMsg({ type: 'err', text: error.message });
      return;
    }
    setMsg({ type: 'ok', text: `Permintaan berhasil ${keputusan.toLowerCase()}.` });
    loadAll();
  }

  async function handleMarkDiproses() {
    if (!header) return;
    await supabase.from('permintaan').update({ status_gudang: 'Diproses' }).eq('id', header.id);
    loadAll();
  }

  async function handleHandoverSubmit() {
    if (!header || !canSubmitHandover || !fotoFile) return;
    setBusy(true);
    setMsg(null);

    try {
      const ttdBlob = await getSigBlobRef.current();
      if (!ttdBlob) throw new Error('Gagal membaca tanda tangan digital.');

      const compressedFoto = await compressImageToJpeg(fotoFile, 1200, 0.75);
      const stamp = Date.now();
      const ttdPath = `${header.id}/ttd-${stamp}.png`;
      const fotoPath = `${header.id}/foto-${stamp}.jpg`;

      const [upTtd, upFoto] = await Promise.all([
        supabase.storage
          .from('bukti-serah-terima')
          .upload(ttdPath, ttdBlob, { contentType: 'image/png', upsert: false }),
        supabase.storage
          .from('bukti-serah-terima')
          .upload(fotoPath, compressedFoto, { contentType: 'image/jpeg', upsert: false }),
      ]);

      if (upTtd.error) throw new Error(`Gagal unggah tanda tangan: ${upTtd.error.message}`);
      if (upFoto.error) throw new Error(`Gagal unggah foto bukti: ${upFoto.error.message}`);

      const payloadItems = items.map((it) => ({
        kode_barang: it.kode_barang,
        jumlah_diserahkan: Math.max(0, Number(deliveredQty[it.kode_barang] ?? 0)),
      }));

      const { error: rpcErr } = await supabase.rpc('proses_serah_terima_barang', {
        p_permintaan_id: header.id,
        p_diterima_oleh: diterimaOleh.trim(),
        p_ttd_penerima_url: ttdPath,
        p_foto_bukti_url: fotoPath,
        p_items: payloadItems,
        p_keterangan: keteranganGudang.trim() || null,
      });

      if (rpcErr) throw new Error(rpcErr.message);

      setMsg({
        type: 'ok',
        text: 'Serah terima selesai! Data barang keluar tercatat dan stok gudang otomatis berkurang.',
      });
      await loadAll();
    } catch (e: unknown) {
      setMsg({ type: 'err', text: e instanceof Error ? e.message : 'Terjadi kesalahan' });
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return <div className="card-soft p-10 text-center text-sm">Memuat detail permintaan...</div>;
  }
  if (!header) {
    return <div className="card-soft p-10 text-center text-sm">Permintaan tidak ditemukan.</div>;
  }

  return (
    <div className="space-y-6">
      <Link
        to="/permintaan"
        className="inline-flex items-center gap-2 text-xs font-bold text-[#1B3B32]/65 hover:text-[#1B3B32]"
      >
        <ArrowLeft className="h-4 w-4" /> Kembali ke Daftar Permintaan
      </Link>

      {msg && (
        <div
          className={`rounded-2xl px-5 py-3.5 text-sm font-semibold ${
            msg.type === 'ok' ? 'bg-[#C6F432] text-[#1B3B32]' : 'bg-rose-100 text-rose-700'
          }`}
        >
          {msg.text}
        </div>
      )}

      {/* Header Informasi Permintaan */}
      <section className="rounded-[2rem] bg-[#1B3B32] p-6 text-white sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#C6F432]">
              {header.master_ruangan?.nama_ruangan}
            </p>
            <h2 className="mt-1 text-2xl font-extrabold">{header.no_permintaan}</h2>
            <p className="mt-1 text-xs text-white/70">
              Diajukan oleh <strong>{header.nama_pemohon}</strong> •{' '}
              {formatTanggal(header.tanggal_pengajuan)}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <span className="rounded-full bg-[#C6F432] px-4 py-1.5 text-xs font-extrabold text-[#1B3B32]">
              Karu: {header.status_kepala_ruangan}
            </span>
            <span className="rounded-full bg-[#264B41] px-4 py-1.5 text-xs font-bold text-white">
              Gudang: {header.status_gudang}
            </span>
          </div>
        </div>

        {header.catatan && (
          <p className="mt-4 rounded-2xl bg-[#264B41] px-4 py-3 text-xs text-white/85">
            Catatan: {header.catatan}
          </p>
        )}
      </section>

      {/* Rincian Barang */}
      <section className="card-soft p-6">
        <h3 className="mb-4 text-base font-bold text-[#1B3B32]">Rincian Barang Diminta</h3>
        <div className="space-y-2.5">
          {items.map((it) => (
            <div
              key={it.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#F6F8F7] p-4"
            >
              <div>
                <p className="text-sm font-bold text-[#1B3B32]">
                  {it.master_barang?.nama_barang ?? it.kode_barang}
                </p>
                <p className="text-xs text-[#1B3B32]/55">
                  {it.kode_barang} • Satuan: {it.master_barang?.satuan}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs">
                <div className="text-center">
                  <p className="text-[#1B3B32]/50">Diminta</p>
                  <p className="text-sm font-extrabold">{it.jumlah_diminta}</p>
                </div>

                <div className="text-center">
                  <p className="text-[#1B3B32]/50">Disetujui</p>
                  {canApprove ? (
                    <input
                      type="number"
                      min={0}
                      max={it.jumlah_diminta}
                      value={approvedQty[it.kode_barang] ?? it.jumlah_diminta}
                      onChange={(e) =>
                        setApprovedQty((p) => ({ ...p, [it.kode_barang]: Number(e.target.value) }))
                      }
                      className="mt-0.5 w-16 rounded-xl bg-white py-1 text-center text-sm font-extrabold ring-2 ring-[#1B3B32]/15 outline-none"
                    />
                  ) : (
                    <p className="text-sm font-extrabold">{it.jumlah_disetujui ?? '—'}</p>
                  )}
                </div>

                <div className="text-center">
                  <p className="text-[#1B3B32]/50">Diserahkan</p>
                  {canHandover ? (
                    <input
                      type="number"
                      min={0}
                      value={deliveredQty[it.kode_barang] ?? 0}
                      onChange={(e) =>
                        setDeliveredQty((p) => ({ ...p, [it.kode_barang]: Number(e.target.value) }))
                      }
                      className="mt-0.5 w-16 rounded-xl bg-white py-1 text-center text-sm font-extrabold ring-2 ring-[#C6F432] outline-none"
                    />
                  ) : (
                    <p className="text-sm font-extrabold">
                      {header.status_gudang === 'Selesai' ? it.jumlah_diserahkan : '—'}
                    </p>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* PANEL 1: Persetujuan Kepala Ruangan */}
      {canApprove && (
        <section className="card-soft space-y-4 p-6">
          <h3 className="text-base font-bold text-[#1B3B32]">Persetujuan Kepala Ruangan</h3>
          <textarea
            rows={2}
            value={catatanKaru}
            onChange={(e) => setCatatanKaru(e.target.value)}
            placeholder="Tambahkan catatan persetujuan atau alasan penolakan (opsional)..."
            className="w-full rounded-2xl bg-[#F6F8F7] p-4 text-sm outline-none focus:ring-2 focus:ring-[#1B3B32]/20"
          />
          <div className="flex flex-wrap gap-3">
            <button
              disabled={busy}
              onClick={() => handleDecision('Disetujui')}
              className="inline-flex items-center gap-2 rounded-2xl bg-[#C6F432] px-6 py-3 text-sm font-extrabold text-[#1B3B32] hover:bg-[#B6E424] disabled:opacity-50"
            >
              <CheckCircle2 className="h-4 w-4" /> Setujui Permintaan
            </button>
            <button
              disabled={busy}
              onClick={() => handleDecision('Ditolak')}
              className="inline-flex items-center gap-2 rounded-2xl bg-rose-100 px-6 py-3 text-sm font-bold text-rose-700 hover:bg-rose-200 disabled:opacity-50"
            >
              <XCircle className="h-4 w-4" /> Tolak
            </button>
          </div>
        </section>
      )}

      {/* PANEL 2: Serah Terima Gudang (Validasi Ketat TTD + Foto) */}
      {canHandover && (
        <section className="card-soft space-y-6 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-extrabold text-[#1B3B32]">
                Konfirmasi Serah Terima Barang (Gudang)
              </h3>
              <p className="text-xs text-[#1B3B32]/55">
                Stok otomatis berkurang setelah tombol konfirmasi diklik. Wajib lengkapi tanda
                tangan digital dan foto bukti serah terima.
              </p>
            </div>
            {header.status_gudang === 'Belum Diproses' && (
              <button
                onClick={handleMarkDiproses}
                className="rounded-2xl bg-[#F6F8F7] px-4 py-2.5 text-xs font-bold text-[#1B3B32] hover:bg-[#E6EFEA]"
              >
                Tandai Sedang Disiapkan
              </button>
            )}
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            {/* Nama Penerima + TTD Digital */}
            <div className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-bold text-[#1B3B32]">
                  Diterima Oleh (Nama Lengkap Penerima) *
                </label>
                <input
                  value={diterimaOleh}
                  onChange={(e) => setDiterimaOleh(e.target.value)}
                  placeholder="Nama pegawai penerima barang"
                  className="w-full rounded-2xl bg-[#F6F8F7] px-4 py-3 text-sm font-medium outline-none focus:ring-2 focus:ring-[#1B3B32]/20"
                />
              </div>

              <SignaturePad
                onChange={(has, getBlob) => {
                  setHasSignature(has);
                  getSigBlobRef.current = getBlob;
                }}
              />
            </div>

            {/* Foto Serah Terima */}
            <div className="space-y-4">
              <div>
                <span className="mb-1.5 inline-flex items-center gap-2 text-sm font-semibold text-[#1B3B32]">
                  <Camera className="h-4 w-4" /> Foto Bukti Serah Terima *
                </span>
                <label className="mt-1 flex h-44 cursor-pointer flex-col items-center justify-center overflow-hidden rounded-2xl bg-[#F6F8F7] transition hover:bg-[#EBF2EE]">
                  {fotoPreview ? (
                    <img
                      src={fotoPreview}
                      alt="Pratinjau serah terima"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="space-y-1 text-center">
                      <Camera className="mx-auto h-7 w-7 text-[#1B3B32]/40" />
                      <p className="text-xs font-bold text-[#1B3B32]/70">
                        Klik untuk ambil foto kamera / unggah file
                      </p>
                      <p className="text-[11px] text-[#1B3B32]/45">
                        Otomatis dikompres agar hemat penyimpanan
                      </p>
                    </div>
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0] ?? null;
                      setFotoFile(f);
                      setFotoPreview(f ? URL.createObjectURL(f) : null);
                    }}
                  />
                </label>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-[#1B3B32]">
                  Keterangan Gudang (Opsional)
                </label>
                <input
                  value={keteranganGudang}
                  onChange={(e) => setKeteranganGudang(e.target.value)}
                  placeholder="Misal: Diserahkan lengkap di ruang gudang"
                  className="w-full rounded-2xl bg-[#F6F8F7] px-4 py-3 text-sm outline-none"
                />
              </div>
            </div>
          </div>

          {/* Checklist Syarat Wajib + Tombol Terkunci */}
          <div className="rounded-2xl bg-[#F6F8F7] p-4">
            <div className="mb-4 flex flex-wrap gap-3 text-xs font-semibold">
              {[
                { ok: hasNamaPenerima, label: 'Nama penerima terisi' },
                { ok: hasSignature, label: 'Tanda tangan digital tersedia' },
                { ok: hasFoto, label: 'Foto serah terima diunggah' },
              ].map((req) => (
                <span
                  key={req.label}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 ${
                    req.ok
                      ? 'bg-[#C6F432] text-[#1B3B32]'
                      : 'bg-white text-[#1B3B32]/45'
                  }`}
                >
                  <Check className="h-3.5 w-3.5" /> {req.label}
                </span>
              ))}
            </div>

            <button
              type="button"
              disabled={!canSubmitHandover}
              onClick={handleHandoverSubmit}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#1B3B32] py-4 text-sm font-extrabold text-[#C6F432] transition hover:bg-[#264B41] disabled:cursor-not-allowed disabled:bg-[#1B3B32]/20 disabled:text-[#1B3B32]/45"
            >
              <PackageCheck className="h-4 w-4" />
              {busy
                ? 'Menyimpan bukti & memotong stok...'
                : canSubmitHandover
                ? 'Konfirmasi Serah Terima & Kurangi Stok Otomatis'
                : 'Lengkapi Nama, Tanda Tangan & Foto untuk Mengaktifkan Konfirmasi'}
            </button>
          </div>
        </section>
      )}

      {/* PANEL 3: Bukti Serah Terima (Jika Sudah Selesai) */}
      {header.status_gudang === 'Selesai' && keluar.length > 0 && (
        <section className="card-soft space-y-4 p-6">
          <div className="flex items-center gap-2 text-[#1B3B32]">
            <ShieldCheck className="h-5 w-5 text-emerald-600" />
            <h3 className="text-base font-extrabold">Bukti Serah Terima Tercatat</h3>
          </div>
          <p className="text-xs text-[#1B3B32]/65">
            Diserahkan oleh <strong>{keluar[0].diserahkan_oleh}</strong> • Diterima oleh{' '}
            <strong>{keluar[0].diterima_oleh}</strong> •{' '}
            {formatTanggal(keluar[0].tanggal_serah_terima)}
          </p>

          {proofUrls && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl bg-[#F6F8F7] p-4">
                <p className="mb-2 text-xs font-bold text-[#1B3B32]/60">Tanda Tangan Penerima</p>
                <img
                  src={proofUrls.ttd}
                  alt="Tanda tangan penerima"
                  className="h-44 w-full rounded-xl bg-white object-contain p-2"
                />
              </div>
              <div className="rounded-2xl bg-[#F6F8F7] p-4">
                <p className="mb-2 text-xs font-bold text-[#1B3B32]/60">Foto Serah Terima</p>
                <img
                  src={proofUrls.foto}
                  alt="Foto bukti serah terima"
                  className="h-44 w-full rounded-xl object-cover"
                />
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}