import '../styles/pembangunan.css';
import LpseKartu from '../components/LpseKartu';

export const metadata = {
  title: 'Pantau Pembangunan Langkat | Langkatalk',
  description: 'Ikut mengawal pembangunan Kabupaten Langkat. Data lelang LPSE dan rencana SIRUP, disalin apa adanya dari sumbernya.',
  alternates: { canonical: 'https://langkatalk.my.id/pantau-pembangunan' },
  openGraph: {
    title: 'Pantau Pembangunan Langkat | Langkatalk',
    description: 'Ikut mengawal pembangunan Kabupaten Langkat. Data lelang LPSE dan rencana SIRUP.',
    url: 'https://langkatalk.my.id/pantau-pembangunan',
    type: 'website',
    images: [{ url: 'https://langkatalk.my.id/supabase/storage/v1/object/public/pin-kartu/pembangunan.webp', width: 1200, height: 630 }],
  },
  twitter: { card: 'summary_large_image', images: ['https://langkatalk.my.id/supabase/storage/v1/object/public/pin-kartu/pembangunan.webp'] },
};

export default function Halaman() {
  return (
    <div className="pc-halaman">
      <header className="pc-header"><a className="pc-kembali" href="/">← Langkatalk</a></header>

      <main className="pc-wrap">
        <section className="pc-kaca">
          <p className="pc-label">PANTAU PEMBANGUNAN</p>
          <h1 className="pb-judul">Uang daerah kita dipakai untuk apa?</h1>
          <p className="pc-sub">Ayo ikut mengawal pembangunan Kabupaten Langkat. Data di halaman ini disalin dari sumber resmi pemerintah dan tidak diubah.</p>
        </section>

        <section className="pc-kaca">
          <h2 className="pb-h">Tender</h2>
          <p className="pb-penjelasan">Tender adalah lelang terbuka. Paket diumumkan di LPSE, penyedia yang memenuhi syarat boleh mengajukan penawaran, lalu panitia mengevaluasi penawaran dan menetapkan pemenang. Prosesnya bisa diikuti dari awal sampai akhir.</p>
          <LpseKartu jenis="lelang" />
        </section>

        <section className="pc-kaca">
          <h2 className="pb-h">Non tender</h2>
          <p className="pb-penjelasan">Non tender adalah pengadaan yang tidak melalui lelang terbuka, misalnya pengadaan langsung atau penunjukan langsung. Pejabat pengadaan memilih penyedia tanpa tahap penawaran terbuka. Biasanya dipakai untuk nilai yang lebih kecil dan prosesnya lebih cepat.</p>
          <LpseKartu jenis="nontender" />
        </section>

        <section className="pc-kaca">
          <h2 className="pb-h">Rencana pembangunan</h2>
          <p className="pb-penjelasan">Sebelum sebuah paket dilelang, paket itu lebih dulu tercatat sebagai rencana di SIRUP. Dari sana kita bisa melihat apa yang direncanakan pemerintah daerah.</p>
          <p className="pb-penjelasan">Lihat rencana pembangunan Kabupaten Langkat di <a href="https://sirup.inaproc.id/sirup/rekap/klpd/D519" target="_blank" rel="noopener">SIRUP Kabupaten Langkat</a>.</p>
        </section>

        <section className="pc-kaca pb-disklaimer">
          <p><b>Sumber data:</b> LPSE Kabupaten Langkat (<a href="https://spse.inaproc.id/langkatkab" target="_blank" rel="noopener">spse.inaproc.id/langkatkab</a>) dan SIRUP Kabupaten Langkat (<a href="https://sirup.inaproc.id/sirup/rekap/klpd/D519" target="_blank" rel="noopener">sirup.inaproc.id</a>). Data disalin dari sumber tersebut apa adanya dan tidak diubah.</p>
          <p><b>Pembaruan:</b> Data diperbarui secara berkala dari sumber resmi.</p>
          <p>Untuk kepastian, cek langsung di sumbernya.</p>
        </section>
      </main>
    </div>
  );
}
