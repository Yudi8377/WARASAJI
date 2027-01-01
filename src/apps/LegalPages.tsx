import type { ReactNode } from 'react';

/**
 * Halaman legal WARASAJI (draf). Konten bersifat kerangka umum layanan SaaS
 * dan WAJIB ditinjau penasihat hukum sebelum dipakai resmi; ganti bagian
 * dalam kurung siku [..] dengan data perusahaan penyelenggara.
 */

function LegalShell({ judul, children }: { judul: string; children: ReactNode }) {
  return (
    <div className="app legal-wrap">
      <header className="page-head">
        <img src={`${import.meta.env.BASE_URL}brand/warasaji-emblem-transparent.png`} alt="Logo WARASAJI" />
        <div>
          <h1>{judul}</h1>
          <p>WARASAJI Warung OS — [nama perusahaan penyelenggara], [alamat], [email kontak]</p>
        </div>
        <a className="btn-ghost" href={import.meta.env.BASE_URL}>← Hub</a>
      </header>
      <article className="legal-body">{children}</article>
      <p className="legal-note">
        Dokumen ini adalah draf internal dan belum merupakan nasihat hukum. Terakhir diperbarui: 31 Desember 2026.
      </p>
    </div>
  );
}

export function SyaratPenggunaan() {
  return (
    <LegalShell judul="Syarat & Ketentuan Penggunaan">
      <h2>1. Tentang WARASAJI</h2>
      <p>
        WARASAJI adalah perangkat lunak layanan (SaaS) untuk operasional warung: menu digital/QR, kasir,
        layar dapur, laporan pemilik, manajemen inventori, SDM & penggajian dasar, CRM pelanggan, dan
        pembukuan pembelian. Dengan mendaftarkan warung atau menggunakan layanan, Anda menyetujui syarat ini.
      </p>
      <h2>2. Akun dan peran</h2>
      <p>
        Setiap warung memiliki akun pemilik serta akun tim (kasir, dapur) dengan hak akses berbeda. Anda
        bertanggung jawab atas kerahasiaan kata sandi dan seluruh aktivitas melalui akun warung Anda.
      </p>
      <h2>3. Langganan dan pembayaran</h2>
      <p>
        WARASAJI menawarkan paket Starter, Pro, dan Cabang dengan siklus bulanan/tahunan. Masa trial diberikan
        sebagaimana ditampilkan saat pendaftaran. Pembayaran yang telah masuk mengaktifkan paket untuk periode
        berjalan dan tidak dapat dikembalikan kecuali diwajibkan hukum. Langganan yang tidak diperpanjang
        berstatus jatuh tempo dan akses fitur berbayar dapat dibatasi setelah masa tenggang berakhir.
      </p>
      <h2>4. Data pelanggan</h2>
      <p>
        Data warung (menu, transaksi, inventori, karyawan, pelanggan) adalah milik warung masing-masing.
        Kami memprosesnya hanya untuk menyelenggarakan layanan. Warung bertanggung jawab atas keabsahan data
        yang diinput, termasuk data pribadi pelanggan/karyawan yang dikelola melalui fitur CRM dan SDM.
      </p>
      <h2>5. Ketersediaan layanan</h2>
      <p>
        Kami berupaya menjaga layanan tersedia dan data tersimpan aman, namun tidak menjamin bebas gangguan.
        Pemeliharaan terjadwal dapat menyebabkan layanan tidak tersedia sementara. Cadangkan data penting
        (mis. ekspor laporan) secara berkala.
      </p>
      <h2>6. Pembatalan</h2>
      <p>
        Anda dapat berhenti menggunakan layanan kapan saja. Penghentian langganan oleh kami dilakukan bila
        terdapat pelanggaran syarat ini atau tunggakan pembayaran, dengan pemberitahuan terlebih dahulu bila
        memungkinkan.
      </p>
      <h2>7. Perubahan syarat</h2>
      <p>
        Syarat ini dapat berubah; perubahan material akan diinformasikan melalui aplikasi atau email.
        Penggunaan berkelanjutan berarti Anda menerima syarat yang baru.
      </p>
    </LegalShell>
  );
}

export function KebijakanPrivasi() {
  return (
    <LegalShell judul="Kebijakan Privasi">
      <h2>1. Data yang kami proses</h2>
      <p>
        Data akun (nama, email, peran), data warung (menu, harga, transaksi, inventori), data karyawan yang
        diinput warung (termasuk nomor WhatsApp untuk slip gaji), serta data pelanggan yang diinput warung
        (nama, nomor WhatsApp, catatan kasbon/poin) untuk fitur CRM.
      </p>
      <h2>2. Tujuan pemrosesan</h2>
      <p>
        Menyelenggarakan layanan, memproses pesanan ke layar dapur, menampilkan laporan, menghitung HPP,
        memfasilitasi komunikasi WhatsApp yang Anda inisiasi (pemanggilan wa.me), serta mengelola langganan
        dan keamanan akun.
      </p>
      <h2>3. Pembagian akses</h2>
      <p>
        Data satu warung hanya dapat diakses oleh tim warung tersebut sesuai perannya dan oleh super-admin
        platform untuk dukungan operasional. Kami tidak menjual data pribadi.
      </p>
      <h2>4. Penyimpanan dan keamanan</h2>
      <p>
        Data tersimpan di infrastruktur cloud dengan kontrol akses per peran (RLS) dan enkripsi saat transit.
        Kami menerapkan pembatasan akses berdasarkan kebutuhan (least privilege) dan meninjau akses berkala.
      </p>
      <h2>5. Hak Anda</h2>
      <p>
        Anda dapat meminta akses, perbaikan, ekspor, atau penghapusan data warung Anda melalui [email kontak].
        Penghapusan akun dapat menghapus data secara permanen setelah masa retensi keamanan berakhir.
      </p>
      <h2>6. Cookie & penyimpanan lokal</h2>
      <p>
        Aplikasi menggunakan penyimpanan peramban (localStorage) untuk sesi login, mode demo lokal, dan
        antrean pesanan offline. Tidak ada cookie pelacakan iklan pihak ketiga.
      </p>
      <h2>7. Kontak</h2>
      <p>
        Pertanyaan privasi: [email kontak privasi]. Kami akan menanggapi sesuai ketentuan hukum yang berlaku
        di Indonesia (termasuk UU PDP).
      </p>
    </LegalShell>
  );
}
