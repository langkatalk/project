import '../styles/halaman-publik.css';

export default function HalamanPublik({ judul, html }) {
  return (
    <>
      <header className="lk-header">
        <a className="lk-logo" href="/">
          <img src="/favicon.png" alt="" width={28} height={28} />
          <span>
            <b>Langkatalk</b>
            <small>Menghubungkan Cerita Langkat</small>
          </span>
        </a>
        <a className="btn btn-tutup btn-kecil" href="/">Beranda</a>
      </header>

      <main className="hp-utama">
        <article className="hp-kartu">
          <h1 className="hp-judul">{judul}</h1>
          <div className="hp-isi" dangerouslySetInnerHTML={{ __html: html }} />
        </article>
      </main>

      <footer className="lk-footer">
        <div className="lk-footer-link">
          <a href="/">Beranda</a>
          <a href="/redaksi">Redaksi</a>
          <a href="/privasi">Privasi</a>
          <a href="/pedoman">Pedoman</a>
          <a href="/tentang">Tentang Kami</a>
          <a href="/masthead">Susunan Redaksi</a>
        </div>
      </footer>
    </>
  );
}
