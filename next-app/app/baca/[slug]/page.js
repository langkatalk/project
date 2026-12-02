// app/baca/[slug]/page.js
// Halaman detail berita. Isi dibersihkan di server, SEO dibuat di server.

import { notFound } from 'next/navigation';
import { getSupabase } from '../../../lib/supabase';
import { getArtikelBaca, getSidebar, getKategoriNames, tanggalIndo } from '../../../lib/berita';
import { bersihkanIsi, teksBiasa } from '../../../lib/sanitize';
import BacaClient from './BacaClient';

export const revalidate = 60;

const SITUS = 'https://langkatalk.my.id';

function hitungMenit(html) {
  const kata = teksBiasa(html).split(' ').filter(Boolean).length;
  return Math.max(1, Math.ceil(kata / 200));
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const sb = getSupabase();
  const a = sb ? await getArtikelBaca(sb, slug) : null;

  if (!a) {
    return { title: 'Berita tidak ditemukan – Langkatalk', robots: { index: false, follow: false } };
  }

  const deskripsi = (a.description || teksBiasa(a.body)).slice(0, 160);
  const url = SITUS + '/baca/' + (a.slug || a.id);

  return {
    title: a.title + ' – Langkatalk',
    description: deskripsi,
    alternates: { canonical: url },
    robots: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1 },
    openGraph: {
      title: a.title,
      description: deskripsi,
      url,
      siteName: 'Langkatalk',
      locale: 'id_ID',
      type: 'article',
      images: a.cover_url ? [{ url: a.cover_url }] : [],
    },
  };
}

function ItemBerita({ x }) {
  return (
    <a className="bt-item" href={'/baca/' + encodeURIComponent(x.slug || x.id)}>
      {x.cover_url && <img src={x.cover_url} alt="" loading="lazy" decoding="async" />}
      <span>{x.title}</span>
    </a>
  );
}

export default async function Halaman({ params, searchParams }) {
  const { slug } = await params;
  const sp = await searchParams;

  // Pratinjau redaksi dikerjakan di batch dashboard
  if (sp && sp.pratinjau) {
    return (
      <main className="bt-utama">
        <p className="lk-status">Pratinjau sedang dipindah ke versi baru. Silakan kembali nanti.</p>
      </main>
    );
  }

  const sb = getSupabase();
  if (!sb) {
    return <main className="bt-utama"><p className="lk-status">Koneksi ke database belum siap.</p></main>;
  }

  const a = await getArtikelBaca(sb, slug);
  if (!a) notFound();

  const [sidebar, kategori] = await Promise.all([getSidebar(sb), getKategoriNames(sb)]);
  const html = bersihkanIsi(a.body);
  const menit = hitungMenit(html);

  let terkait = [];
  if (a.related_ids && a.related_ids.length) {
    const r = await sb.from('articles')
      .select('id,title,slug,cover_url')
      .in('id', a.related_ids.map(Number))
      .eq('status', 'terbit')
      .is('deleted_at', null);
    terkait = r.data || [];
  }

  const url = SITUS + '/baca/' + (a.slug || a.id);
  const dataTerstruktur = {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    headline: a.title,
    description: (a.description || teksBiasa(a.body)).slice(0, 160),
    image: a.cover_url ? [a.cover_url] : [],
    datePublished: a.published_at,
    mainEntityOfPage: url,
    author: { '@type': 'Person', name: a.author_name || 'Redaksi' },
    publisher: {
      '@type': 'Organization',
      name: 'Langkatalk',
      logo: { '@type': 'ImageObject', url: SITUS + '/favicon.png' },
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(dataTerstruktur) }}
      />

      <header className="bt-header">
        <div className="bt-kiri">
          <a className="bt-ikon-home" href="/" aria-label="Beranda">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.5V21h14V9.5" />
            </svg>
          </a>
          <details className="bt-kat">
            <summary className="bt-tombol-kat">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" />
                <rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" />
              </svg>
              <span>Kategori</span>
              <svg className="bt-chev" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="m6 9 6 6 6-6" />
              </svg>
            </summary>
            <div className="bt-menu">
              {kategori.map((n) => (
                <a key={n} href={'/kategori/' + encodeURIComponent(n)}>{n}</a>
              ))}
            </div>
          </details>
        </div>

        <div className="bt-kanan">
          <a className="btn btn-utama btn-kecil" href="/redaksi">Masuk</a>
        </div>
      </header>

        <a className="bt-logo" href="/">
          <img src="/logo-landscape.png" alt="Langkatalk – Menghubungkan Cerita Langkat" width={260} height={70} />
        </a>
              
      <div className="bt-wrap">
        <main className="bt-utama">
          <BacaClient
            artikel={a}
            html={html}
            menit={menit}
            terkait={terkait}
            tags={a.tags || []}
            tanggal={tanggalIndo(a.published_at)}
          />
        </main>

        <aside className="bt-samping" aria-label="Berita lainnya">
          <section className="bt-blok">
            <h2>Breaking news</h2>
            {sidebar.breaking.length
              ? sidebar.breaking.map((x) => <ItemBerita key={x.id} x={x} />)
              : <p className="bt-kosong">Belum ada berita.</p>}
          </section>
          <section className="bt-blok">
            <h2>Berita terpopuler</h2>
            {sidebar.populer.length
              ? (
                <ol className="bt-populer">
                  {sidebar.populer.slice(0, 10).map((x) => (
                    <li key={x.id}>
                      <ItemBerita x={x} />
                    </li>
                  ))}
                </ol>
              )
              : <p className="bt-kosong">Belum ada data.</p>}
          </section>
          <section className="bt-blok">
            <h2>Komentar terbaru</h2>
            {sidebar.komentar.length
              ? sidebar.komentar.map((c, i) => (
                  <a key={i} className="bt-komen" href={'/baca/' + c.article_id} style={{ textDecoration: 'none', display: 'block' }}>
                    <b>{c.guest_name}</b>
                    <small>{tanggalIndo(c.created_at)}</small>
                    <p>{c.body}</p>
                  </a>
                ))
              : <p className="bt-kosong">Belum ada komentar.</p>}
          </section>
        </aside>
      </div>

      <footer className="bt-footer">
        <div className="bt-footer-grid">
          <div>
            <img src="/logo-landscape.png" alt="Langkatalk" className="bt-footer-logo" width={220} height={60} />
            <p className="bt-footer-teks">[Alamat lengkap akan diisi setelah legalitas selesai]</p>
            <p className="bt-footer-teks">[Nomor telepon akan diisi setelah legalitas selesai]</p>
            <p className="bt-footer-teks">[Email redaksi akan diisi setelah legalitas selesai]</p>
          </div>
          <div>
            <p className="bt-footer-judul">Kategori</p>
            <ul className="bt-footer-kat">
              {kategori.map((n) => (
                <li key={n}><a href={'/kategori/' + encodeURIComponent(n)}>{n}</a></li>
              ))}
            </ul>
          </div>
        </div>
        <div className="bt-footer-bawah">
          <a href="/tentang">Tentang Kami</a>
          <a href="/masthead">Susunan Redaksi</a>
          <span>Info Iklan</span>
          <span>Karir</span>
          <span>Kontak</span>
          <a href="/pedoman">Pedoman Media Siber</a>
          <span>Pedoman AI</span>
          <a href="/privasi">Privasi</a>
          <span className="bt-copy">©2026 Langkatalk</span>
        </div>
      </footer>
    </>
  );
}
