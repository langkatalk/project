import '../styles/halaman-publik.css';

export const metadata = {
  title: 'Halaman tidak ditemukan – Langkatalk',
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <main className="hp-utama">
      <section className="hp-kartu" style={{ textAlign: 'center' }}>
        <h1 className="hp-judul">Halaman tidak ditemukan</h1>
        <p className="hp-isi">
          <p>Alamat yang kamu buka tidak tersedia. Kembali ke <a href="/">beranda Langkatalk</a>.</p>
        </p>
      </section>
    </main>
  );
}
