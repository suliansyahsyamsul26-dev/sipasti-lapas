import { ReactNode, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  ClipboardList,
  PlusCircle,
  Package,
  QrCode,
  Bell,
  LogOut,
  Menu,
  X,
  CheckCheck,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { NotifikasiItem } from '../types/database';
import { formatTanggal } from '../lib/imageUtils';

export function Layout({ children }: { children: ReactNode }) {
  const { profile, signOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [mobileMenu, setMobileMenu] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifs, setNotifs] = useState<NotifikasiItem[]>([]);
  const [toast, setToast] = useState<NotifikasiItem | null>(null);

  const unreadCount = notifs.filter((n) => !n.sudah_dibaca).length;

  useEffect(() => {
    if (!profile) return;

    supabase
      .from('notifikasi')
      .select('*')
      .eq('penerima_id', profile.id)
      .order('created_at', { ascending: false })
      .limit(25)
      .then(({ data }) => {
        if (data) setNotifs(data as NotifikasiItem[]);
      });

    const channel = supabase
      .channel(`notif-${profile.id}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifikasi',
          filter: `penerima_id=eq.${profile.id}`,
        },
        (payload) => {
          const item = payload.new as NotifikasiItem;
          setNotifs((prev) => [item, ...prev]);
          setToast(item);
          setTimeout(() => setToast(null), 6000);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [profile]);

  async function openNotif(item: NotifikasiItem) {
    if (!item.sudah_dibaca) {
      await supabase.from('notifikasi').update({ sudah_dibaca: true }).eq('id', item.id);
      setNotifs((prev) => prev.map((n) => (n.id === item.id ? { ...n, sudah_dibaca: true } : n)));
    }
    setNotifOpen(false);
    if (item.link_path) navigate(item.link_path);
  }


   async function markAllRead() {
    if (!profile || unreadCount === 0) return;
    await supabase
      .from('notifikasi')
      .update({ sudah_dibaca: true })
      .eq('penerima_id', profile.id)
      .eq('sudah_dibaca', false);
    setNotifs((prev) => prev.map((n) => ({ ...n, sudah_dibaca: true })));
  }

  async function clearAllNotifs() {
    if (!profile || notifs.length === 0) return;
    const { error } = await supabase
      .from('notifikasi')
      .delete()
      .eq('penerima_id', profile.id);
    if (!error) setNotifs([]);
  }

  const navItems = [
    { label: 'Dashboard', to: '/', icon: LayoutDashboard, show: true },
    {
      label: 'Ajukan Barang',
      to: '/permintaan/baru',
      icon: PlusCircle,
      show: Boolean(profile?.kode_ruangan),
    },
    { label: 'Daftar Permintaan', to: '/permintaan', icon: ClipboardList, show: true },
    { label: 'Stok & Gudang', to: '/stok', icon: Package, show: true },
    {
      label: 'QR Code Ruangan',
      to: '/qr-code',
      icon: QrCode,
      show: profile?.peran === 'ADMIN' || profile?.peran === 'PETUGAS_GUDANG',
    },
  ].filter((item) => item.show);

  const roleBadge: Record<string, string> = {
    ADMIN: 'Admin TI',
    PETUGAS_GUDANG: 'Petugas Gudang',
    KEPALA_RUANGAN: 'Kepala Ruangan',
    PEMOHON: 'Pegawai Pemohon',
  };

  return (
    <div className="min-h-screen bg-[#F6F8F7] lg:flex">
      {/* Sidebar Desktop */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex h-screen w-64 shrink-0 flex-col justify-between bg-[#1B3B32] p-5 text-white transition-transform lg:static lg:translate-x-0 ${
    mobileMenu ? 'translate-x-0' : '-translate-x-full'
  }`}
        >
        <div className="space-y-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#C6F432] font-extrabold text-[#1B3B32]">
              SP
            </div>
            <div>
              <p className="text-base font-bold tracking-tight">SIPASTI LAPAS</p>
              <p className="text-xs text-white/60">Persediaan & Permintaan</p>
            </div>
          </div>

          <nav className="mt-8 flex-1 space-y-1.5 overflow-y-auto">
            {navItems.map((item) => {
              const active =
                item.to === '/'
                  ? location.pathname === '/'
                  : location.pathname === item.to ||
                    (item.to === '/permintaan' &&
                      location.pathname.startsWith('/permintaan/') &&
                      location.pathname !== '/permintaan/baru');
              const Icon = item.icon;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-semibold transition ${
                    active
                      ? 'bg-[#C6F432] text-[#1B3B32]'
                      : 'text-white/75 hover:bg-[#264B41] hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

       <div className="mt-auto rounded-2xl bg-[#264B41] p-4">
          <p className="truncate text-sm font-bold">{profile?.nama_pegawai}</p>
          <p className="mt-0.5 text-xs text-[#C6F432]">{roleBadge[profile?.peran ?? '']}</p>
          {profile?.master_ruangan?.nama_ruangan && (
            <p className="mt-1 truncate text-xs text-white/65">{profile.master_ruangan.nama_ruangan}</p>
          )}
          <button
            onClick={() => signOut()}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-white/10 py-2 text-xs font-semibold text-white hover:bg-white/20"
          >
            <LogOut className="h-3.5 w-3.5" /> Keluar
          </button>
        </div>
      </aside>

      {/* Konten Utama */}
      <div className="flex h-screen min-w-0 flex-1 flex-col overflow-hidden">
        {/* Topbar */}
        <header className="z-30 flex shrink-0 items-center justify-between bg-[#F6F8F7]/90 px-4 py-4 backdrop-blur sm:px-8">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileMenu(true)}
              className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white text-[#1B3B32] shadow-sm lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-lg font-bold text-[#1B3B32]">
                Halo, {profile?.nama_pegawai?.split(' ')[0]}
              </h1>
              <p className="text-xs text-[#1B3B32]/55">
                {profile?.master_ruangan?.nama_ruangan ?? 'Pusat Administrasi & Gudang'}
              </p>
            </div>
          </div>

          {/* Lonceng Notifikasi */}
          <div className="relative">
            <button
              onClick={() => setNotifOpen((v) => !v)}
              className="relative flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-[#1B3B32] shadow-sm transition hover:bg-[#EAF1ED]"
            >
              <Bell className="h-5 w-5" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#C6F432] px-1 text-[11px] font-extrabold text-[#1B3B32]">
                  {unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 mt-3 w-80 overflow-hidden rounded-3xl bg-white p-4 shadow-2xl sm:w-96">
               <div className="mb-3 flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-[#1B3B32]">Notifikasi</span>
                  <div className="flex items-center gap-3">
                    {unreadCount > 0 && (
                      <button
                        onClick={markAllRead}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#1B3B32]/70 hover:text-[#1B3B32]"
                      >
                        <CheckCheck className="h-3.5 w-3.5" /> Dibaca
                      </button>
                    )}
                    {notifs.length > 0 && (
                      <button
                        onClick={clearAllNotifs}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:text-rose-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Bersihkan
                      </button>
                  )}
                </div>
                </div>
                <div className="max-h-80 space-y-2 overflow-y-auto">
                  {notifs.length === 0 ? (
                    <p className="py-8 text-center text-xs text-[#1B3B32]/45">Belum ada notifikasi.</p>
                  ) : (
                    notifs.map((n) => (
                      <button
                        key={n.id}
                        onClick={() => openNotif(n)}
                        className={`w-full rounded-2xl p-3 text-left transition ${
                          n.sudah_dibaca ? 'bg-[#F6F8F7]/60' : 'bg-[#EEF6E8]'
                        } hover:bg-[#E4EFEA]`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-xs font-bold text-[#1B3B32]">{n.judul}</p>
                          {!n.sudah_dibaca && (
                            <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#1B3B32]" />
                          )}
                        </div>
                        <p className="mt-1 line-clamp-2 whitespace-pre-line text-xs text-[#1B3B32]/70">
                          {n.pesan}
                        </p>
                        <p className="mt-1.5 text-[10px] text-[#1B3B32]/45">
                          {formatTanggal(n.created_at)}
                        </p>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </header>

        {/* Drawer Mobile */}
        {mobileMenu && (
          <div className="no-print fixed inset-0 z-50 flex lg:hidden">
            <div className="flex w-72 flex-col justify-between bg-[#1B3B32] p-6 text-white shadow-2xl">
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <span className="text-base font-bold">SIPASTI LAPAS</span>
                  <button onClick={() => setMobileMenu(false)} className="rounded-xl bg-white/10 p-2">
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <nav className="space-y-1.5">
                  {navItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.to}
                        to={item.to}
                        onClick={() => setMobileMenu(false)}
                        className="flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-semibold text-white/85 hover:bg-[#264B41]"
                      >
                        <Icon className="h-4 w-4" /> {item.label}
                      </Link>
                    );
                  })}
                </nav>
              </div>
              <button
                onClick={() => signOut()}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-white/10 py-3 text-sm font-semibold"
              >
                <LogOut className="h-4 w-4" /> Keluar
              </button>
            </div>
            <div className="flex-1 bg-black/35" onClick={() => setMobileMenu(false)} />
          </div>
        )}

        {/* Toast Realtime Popup */}
        {toast && (
          <div
            onClick={() => {
              openNotif(toast);
              setToast(null);
            }}
            className="no-print fixed right-4 bottom-4 z-50 max-w-sm cursor-pointer rounded-2xl bg-[#1B3B32] p-4 text-white shadow-2xl"
          >
            <p className="text-xs font-bold text-[#C6F432]">{toast.judul}</p>
            <p className="mt-1 line-clamp-2 text-xs text-white/85">{toast.pesan}</p>
          </div>
        )}

        <main className="flex-1 overflow-y-auto px-4 pb-10 pt-2 sm:px-8">
          {children}</main>
      </div>
    </div>
  );
}