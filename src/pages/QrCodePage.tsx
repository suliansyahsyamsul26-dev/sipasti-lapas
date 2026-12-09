import { QRCodeCanvas } from 'qrcode.react';
import { Printer } from 'lucide-react';

export function QrCodePage() {
  const portalUrl = `${window.location.origin}/permintaan/baru`;

  return (
    <div className="mx-auto max-w-lg space-y-6 text-center">
      <div className="no-print flex items-center justify-between">
        <div className="text-left">
          <h2 className="text-2xl font-extrabold text-[#1B3B32]">QR Code Permintaan</h2>
          <p className="text-xs text-[#1B3B32]/55">
            Satu QR Code untuk ditempel di seluruh ruangan (pengguna tetap login sesuai peran).
          </p>
        </div>
        <button
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-2xl bg-[#C6F432] px-5 py-3 text-sm font-extrabold text-[#1B3B32]"
        >
          <Printer className="h-4 w-4" /> Cetak Poster
        </button>
      </div>

      {/* Kartu Poster Siap Cetak */}
      <div className="rounded-[2.25rem] bg-[#1B3B32] p-8 text-white shadow-xl">
        <span className="inline-block rounded-full bg-[#264B41] px-4 py-1.5 text-xs font-bold text-[#C6F432]">
          SIPASTI LAPAS
        </span>
        <h3 className="mt-4 text-2xl font-extrabold">Scan untuk Ajukan Permintaan Barang</h3>
        <p className="mt-1 text-xs text-white/70">
          Arahkan kamera ponsel, lalu masuk menggunakan akun pegawai ruangan Anda.
        </p>

        <div className="mx-auto my-7 inline-block rounded-3xl bg-white p-6">
          <QRCodeCanvas value={portalUrl} size={230} fgColor="#1B3B32" level="H" />
        </div>

        <p className="break-all rounded-2xl bg-[#264B41] px-4 py-2.5 text-xs font-medium text-white/80">
          {portalUrl}
        </p>
      </div>
    </div>
  );
}