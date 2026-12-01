import HalamanPublik from '../components/HalamanPublik';
import { getHalaman, JUDUL_HALAMAN } from '../../lib/halaman';

export const revalidate = 300;
const KUNCI = 'masthead';

export async function generateMetadata() {
  return {
    title: JUDUL_HALAMAN[KUNCI] + ' – Langkatalk',
    alternates: { canonical: 'https://langkatalk.my.id/' + KUNCI },
    openGraph: { title: JUDUL_HALAMAN[KUNCI] + ' – Langkatalk', url: 'https://langkatalk.my.id/' + KUNCI, type: 'website', images: [{ url: 'https://langkatalk.my.id/og-default.jpg', width: 1200, height: 630 }] },
    twitter: { card: 'summary_large_image', images: ['https://langkatalk.my.id/og-default.jpg'] },
  };
}

export default async function Halaman() {
  const h = await getHalaman(KUNCI);
  return <HalamanPublik judul={h.judul} html={h.html} />;
}
