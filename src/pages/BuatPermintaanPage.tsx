import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Plus, Minus, Trash2, Send } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { BarangStok } from '../types/database';

interface CartItem {
  barang: BarangStok;
  qty: number;
}

export function BuatPermintaanPage() {
  const { profile } = useAuth();
  const navigate = useNavigate();

  const [barangList, setBarangList] = useState<BarangStok[]>([]);
  const [kebutuhanCodes, setKebutuhanCodes] = useState<Set<string>>(new Set());
  const [mode, setMode] = useState<'KEBUTUHAN' | 'SEMUA'>('SEMUA');
  const [query, setQuery] = useState('');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [catatan, setCatatan] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    supabase
      .from('v_master_barang_stok')
      .select('*')
      .order('nama_barang')
      .then(({ data }) => setBarangList((data as BarangStok[]) ?? []));

    if (profile?.kode_ruangan) {
      supabase
        .from('kebutuhan_ruangan')
        .select('kode_barang')
        .eq('kode_ruangan', profile.kode_ruangan)
        .then(({ data }) => {
          if (data && data.length > 0) {
            setKebutuhanCodes(new Set(data.map((d) => d.kode_barang)));
            setMode('KEBUTUHAN');
          }
        });
    }
  }, [profile]);

  const filteredBarang = useMemo(() => {
    return barangList.filter((b) => {
      if (mode === 'KEBUTUHAN' && kebutuhanCodes.size > 0 && !kebutuhanCodes.has(b.kode_barang)) {
        return false;
      }
      if (!query.trim()) return true;
      const q = query.toLowerCase();
      return (
        b.nama_barang.toLowerCase().includes(q) ||
        b.kode_barang.toLowerCase().includes(q) ||
        b.kategori.toLowerCase().includes(q)
      );
    });
  }, [barangList, mode, kebutuhanCodes, query]);

  function addToCart(barang: BarangStok) {
    setCart((prev) => {
      const existing = prev.find((c) => c.barang.kode_barang === barang.kode_barang);
      if (existing) {
        return prev.map((c) =>
          c.barang.kode_barang === barang.kode_barang ? { ...c, qty: c.qty + 1 } : c
        );
      }
      return [...prev, { barang, qty: 1 }];
    });
  }

  function updateQty(kode: string, delta: number) {
    setCart((prev) =>
      prev
        .map((c) => (c.barang.kode_barang === kode ? { ...c, qty: c.qty + delta } : c))
        .filter((c) => c.qty > 0)
    );
  }

  async function handleSubmit() {
    if (cart.length === 0) return;
    setSubmitting(true);
    setError(null);

    const payloadItems = cart.map((c) => ({
      kode_barang: c.barang.kode_barang,
      jumlah_diminta: c.qty,
    }));

    const { data, error: rpcErr } = await supabase.rpc('ajukan_permintaan', {
      p_catatan: catatan.trim() || null,
      p_items: payloadItems,
    });

    setSubmitting(false);
    if (rpcErr) {
      setError(rpcErr.message);
      return;
    }
    navigate(`/permintaan/${data}`);
  }

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      {/* Katalog Barang */}
      <div className="space-y-4 lg:col-span-2">
        <div>
          <h2 className="text-2xl font-extrabold text-[#1B3B32]">Ajukan Permintaan Barang</h2>
          <p className="text-xs text-[#1B3B32]/55">
            Ruangan: <strong>{profile?.master_ruangan?.nama_ruangan}</strong> • Stok baru berkurang
            setelah barang resmi diserahkan gudang.
          </p>
        </div>

        <div className="card-soft space-y-3 p-4">
          <div className="flex flex-wrap items-center gap-2">
            {kebutuhanCodes.size > 0 && (
              <button
                onClick={() => setMode('KEBUTUHAN')}
                className={`rounded-full px-4 py-2 text-xs font-bold ${
                  mode === 'KEBUTUHAN'
                    ? 'bg-[#1B3B32] text-[#C6F432]'
                    : 'bg-[#F6F8F7] text-[#1B3B32]/70'
                }`}
              >
                Kebutuhan Ruangan Saya ({kebutuhanCodes.size})
              </button>
            )}
            <button
              onClick={() => setMode('SEMUA')}
              className={`rounded-full px-4 py-2 text-xs font-bold ${
                mode === 'SEMUA'
                  ? 'bg-[#1B3B32] text-[#C6F432]'
                  : 'bg-[#F6F8F7] text-[#1B3B32]/70'
              }`}
            >
              Semua Katalog ({barangList.length})
            </button>
          </div>

          <div className="flex items-center gap-3 rounded-2xl bg-[#F6F8F7] px-4 py-3">
            <Search className="h-4 w-4 text-[#1B3B32]/45" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari nama barang, kode, atau kategori..."
              className="w-full bg-transparent text-sm outline-none"
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {filteredBarang.map((b) => {
            const inCart = cart.find((c) => c.barang.kode_barang === b.kode_barang);
            return (
              <div
                key={b.kode_barang}
                className="card-soft flex items-center justify-between gap-3 p-4"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-[#1B3B32]">{b.nama_barang}</p>
                  <p className="mt-0.5 text-[11px] text-[#1B3B32]/55">
                    {b.kode_barang} • {b.kategori} • Satuan: {b.satuan}
                  </p>
                  <p className="mt-1 text-[11px] font-semibold text-[#1B3B32]/75">
                    Stok gudang: {b.stok_akhir === null ? 'Belum diisi' : `${b.stok_akhir} ${b.satuan}`}
                  </p>
                </div>

                {inCart ? (
                  <div className="flex shrink-0 items-center gap-1.5 rounded-full bg-[#1B3B32] p-1 text-white">
                    <button
                      onClick={() => updateQty(b.kode_barang, -1)}
                      className="rounded-full p-1 hover:bg-white/15"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="min-w-5 text-center text-xs font-bold">{inCart.qty}</span>
                    <button
                      onClick={() => updateQty(b.kode_barang, 1)}
                      className="rounded-full bg-[#C6F432] p-1 text-[#1B3B32]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => addToCart(b)}
                    className="shrink-0 rounded-2xl bg-[#F6F8F7] px-3.5 py-2 text-xs font-bold text-[#1B3B32] transition hover:bg-[#C6F432]"
                  >
                    + Pilih
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Ringkasan Keranjang Pengajuan */}
      <div className="h-fit space-y-4 rounded-[1.75rem] bg-[#1B3B32] p-6 text-white lg:sticky lg:top-24">
        <h3 className="text-base font-extrabold">Daftar Pengajuan ({cart.length} item)</h3>

        {cart.length === 0 ? (
          <p className="rounded-2xl bg-[#264B41] p-5 text-center text-xs text-white/65">
            Pilih barang dari katalog untuk mulai membuat permintaan.
          </p>
        ) : (
          <div className="max-h-72 space-y-2.5 overflow-y-auto pr-1">
            {cart.map((c) => (
              <div
                key={c.barang.kode_barang}
                className="flex items-center justify-between gap-2 rounded-2xl bg-[#264B41] p-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold">{c.barang.nama_barang}</p>
                  <p className="text-[11px] text-white/65">
                    {c.qty} {c.barang.satuan}
                  </p>
                </div>
                <button
                  onClick={() => updateQty(c.barang.kode_barang, -c.qty)}
                  className="rounded-xl p-1.5 text-white/60 hover:bg-white/10 hover:text-rose-300"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-white/75">
            Catatan Tambahan (Opsional)
          </label>
          <textarea
            rows={3}
            value={catatan}
            onChange={(e) => setCatatan(e.target.value)}
            placeholder="Misal: Untuk kebutuhan laporan bulanan..."
            className="w-full rounded-2xl bg-[#264B41] p-3 text-xs text-white placeholder-white/40 outline-none focus:ring-2 focus:ring-[#C6F432]/40"
          />
        </div>

        {error && <p className="rounded-xl bg-rose-500/20 p-3 text-xs text-rose-200">{error}</p>}

        <button
          disabled={cart.length === 0 || submitting}
          onClick={handleSubmit}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#C6F432] py-3.5 text-sm font-extrabold text-[#1B3B32] transition hover:bg-[#B6E424] disabled:cursor-not-allowed disabled:opacity-45"
        >
          <Send className="h-4 w-4" />
          {submitting ? 'Mengirim...' : 'Kirim ke Kepala Ruangan'}
        </button>
      </div>
    </div>
  );
}