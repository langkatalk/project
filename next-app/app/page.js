// app/page.js: beranda. Data awal dirender di server supaya mesin pencari langsung melihat isinya.

import { getSupabase } from '../lib/supabase';
import { terbitQuery, ambilFotoPenulis, KATEGORI_CADANGAN, UKURAN } from '../lib/berita';
import { getZona } from '../lib/zona';
import { getSiaga } from '../lib/siaga';
import { getHarga } from '../lib/harga';
import BerandaClient from './BerandaClient';
import ZonaPin from './components/ZonaPin';
import { TickerHarga } from './components/HargaPangan';

export const revalidate = 60;

const URL_SITUS = 'https://langkatalk.my.id';
const DESKRIPSI = 'Portal berita investigasi, cerita lokal, dan jurnalisme sosial dari Langkat, Sumatera Utara.';

export const metadata = {
  title: 'Langkatalk – Menghubungkan Cerita Langkat',
  description: DESKRIPSI,
  alternates: {
    canonical: URL_SITUS + '/',
    types: { 'application/rss+xml': 'https://langkatalk.vercel.app/api/rss' },
  },
  robots: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1 },
  openGraph: {
    title: 'Langkatalk – Menghubungkan Cerita Langkat',
    description: DESKRIPSI,
    url: URL_SITUS + '/',
    siteName: 'Langkatalk',
    locale: 'id_ID',
    type: 'website',
    images: [{ url: URL_SITUS + '/favicon.png' }],
  },
};

async function ambilAwal() {
  const sb = getSupabase();
  if (!sb) return { berita: [], peta: {}, kategori: KATEGORI_CADANGAN };

  const [b, k] = await Promise.all([
    terbitQuery(sb).range(0, UKURAN - 1),
    sb.from('categories').select('name').order('sort', { ascending: true }),
  ]);

  const berita = b.data || [];
  const peta = await ambilFotoPenulis(sb, berita);
  const kategori = !k.error && k.data && k.data.length
    ? k.data.map((x) => x.name)
    : KATEGORI_CADANGAN;

  return { berita, peta, kategori };
}

export default async function Beranda() {
  const [{ berita, peta, kategori }, zona, siaga, harga] = await Promise.all([
    ambilAwal(), getZona(), getSiaga(), getHarga(),
  ]);

  const dataTerstruktur = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': URL_SITUS + '/#situs',
        url: URL_SITUS + '/',
        name: 'Langkatalk',
        description: DESKRIPSI,
        inLanguage: 'id-ID',
      },
      {
        '@type': 'Organization',
        '@id': URL_SITUS + '/#organisasi',
        name: 'Langkatalk',
        url: URL_SITUS + '/',
        logo: { '@type': 'ImageObject', url: URL_SITUS + '/favicon.png' },
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(dataTerstruktur) }}
      />
      <BerandaClient
        awal={berita}
        peta={peta}
        kategori={kategori}
        zona={<ZonaPin pin={zona.pin} artikel={zona.artikel} siaga={siaga} harga={harga} />}
        ticker={<TickerHarga items={harga.items} />}
      />
    </>
  );
}
