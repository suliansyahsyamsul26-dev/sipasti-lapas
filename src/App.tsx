import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { ReactNode } from 'react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { Layout } from './components/Layout';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { PermintaanListPage } from './pages/PermintaanListPage';
import { BuatPermintaanPage } from './pages/BuatPermintaanPage';
import { DetailPermintaanPage } from './pages/DetailPermintaanPage';
import { StokGudangPage } from './pages/StokGudangPage';
import { QrCodePage } from './pages/QrCodePage';

function Protected({ children }: { children: ReactNode }) {
  const { session, profile, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F6F8F7] text-sm font-semibold text-[#1B3B32]">
        Memuat SIPASTI LAPAS...
      </div>
    );
  }
  if (!session || !profile) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }
  return <Layout>{children}</Layout>;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/" element={<Protected><DashboardPage /></Protected>} />
          <Route path="/permintaan" element={<Protected><PermintaanListPage /></Protected>} />
          <Route path="/permintaan/baru" element={<Protected><BuatPermintaanPage /></Protected>} />
          <Route path="/permintaan/:id" element={<Protected><DetailPermintaanPage /></Protected>} />
          <Route path="/stok" element={<Protected><StokGudangPage /></Protected>} />
          <Route path="/qr-code" element={<Protected><QrCodePage /></Protected>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}