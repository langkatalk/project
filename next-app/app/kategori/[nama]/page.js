// Halaman kategori publik = beranda yang sudah difilter kategori

import { getSupabase } from '../../../lib/supabase';
import { terbitQuery, ambilFotoPenulis, getKategoriNames, UKURAN } from '../../../lib/berita';
import BerandaClient from '../../BerandaClient';

export const revalidate = 60;

const SITUS = 'https://langkatalk.my.id';

export async function generateMetadata({ params }) {
  const { nama } = await params;
  const n = decodeURIComponent(nama);
  return {
    title: n + ' – Langkatalk',
    description: 'Berita ' + n + ' dari Langkatalk.',
    alternates: { canonical: SITUS + '/kategori/' + encodeURIComponent(n) },
  };
}

export default async function Halaman({ params }) {
  const { nama } = await params;
  const n = decodeURIComponent(nama);
  const sb = getSupabase();

  if (!sb) return <main className="lk-status">Koneksi ke database belum siap.</main>;

  const [b, kategori] = await Promise.all([
    terbitQuery(sb).eq('category', n).range(0, UKURAN - 1),
    getKategoriNames(sb),
  ]);
  const data = b.data || [];
  const peta = await ambilFotoPenulis(sb, data);

  return <BerandaClient awal={data} peta={peta} kategori={kategori} filterAwal={n} />;
}
