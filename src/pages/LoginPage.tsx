import { FormEvent, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Lock, Mail, ArrowRight } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

export function LoginPage() {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? '/';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const err = await signIn(email.trim(), password);
    setBusy(false);
    if (err) {
      setError('Email atau kata sandi salah, atau akun belum terdaftar aktif.');
      return;
    }
    navigate(from, { replace: true });
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F6F8F7] p-4">
      <div className="grid w-full max-w-4xl overflow-hidden rounded-[2rem] bg-white shadow-[0_20px_60px_rgba(27,59,50,0.08)] md:grid-cols-2">
        {/* Sisi Kiri: Brand Deep Forest */}
        <div className="flex flex-col justify-between bg-[#1B3B32] p-8 text-white sm:p-10">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#C6F432] text-base font-extrabold text-[#1B3B32]">
              SP
            </div>
            <span className="text-lg font-bold tracking-tight">SIPASTI LAPAS</span>
          </div>

          <div className="my-10 space-y-4">
            <span className="inline-block rounded-full bg-[#264B41] px-3.5 py-1 text-xs font-semibold text-[#C6F432]">
              Sistem Persediaan & Permintaan
            </span>
            <h2 className="text-3xl leading-tight font-extrabold">
              Ajukan barang & pantau stok secara real-time.
            </h2>
            <p className="text-sm leading-relaxed text-white/70">
              Terhubung otomatis dari pengajuan ruangan, persetujuan kepala ruangan, hingga serah
              terima gudang dengan bukti digital.
            </p>
          </div>

          <p className="text-xs text-white/50">
            QR Code ruangan mengarah langsung ke portal ini — masuk dengan akun resmi Anda.
          </p>
        </div>

        {/* Sisi Kanan: Form */}
        <div className="flex flex-col justify-center p-8 sm:p-10">
          <h3 className="text-2xl font-extrabold text-[#1B3B32]">Masuk Akun</h3>
          <p className="mt-1 text-sm text-[#1B3B32]/55">
            Gunakan email resmi yang terdaftar di SIPASTI.
          </p>

          <form onSubmit={handleSubmit} className="mt-8 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#1B3B32]/70">Email</label>
              <div className="flex items-center gap-3 rounded-2xl bg-[#F6F8F7] px-4 py-3.5 focus-within:ring-2 focus-within:ring-[#1B3B32]/20">
                <Mail className="h-4 w-4 text-[#1B3B32]/45" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@sipasti.local"
                  className="w-full bg-transparent text-sm outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#1B3B32]/70">
                Kata Sandi
              </label>
              <div className="flex items-center gap-3 rounded-2xl bg-[#F6F8F7] px-4 py-3.5 focus-within:ring-2 focus-within:ring-[#1B3B32]/20">
                <Lock className="h-4 w-4 text-[#1B3B32]/45" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-transparent text-sm outline-none"
                />
              </div>
            </div>

            {error && (
              <div className="rounded-2xl bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#C6F432] py-3.5 text-sm font-bold text-[#1B3B32] transition hover:bg-[#B6E424] disabled:opacity-50"
            >
              {busy ? 'Memeriksa akun...' : 'Masuk ke SIPASTI'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}