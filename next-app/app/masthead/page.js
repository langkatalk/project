import HalamanPublik from '../components/HalamanPublik';
import { getHalaman, JUDUL_HALAMAN } from '../../lib/halaman';

export const revalidate = 300;
const KUNCI = 'masthead';

export async function generateMetadata() {
  return {
    title: JUDUL_HALAMAN[KUNCI] + ' – Langkatalk',
    alternates: { canonical: 'https://langkatalk.my.id/' + KUNCI },
  };
}

export default async function Halaman() {
  const h = await getHalaman(KUNCI);
  return <HalamanPublik judul={h.judul} html={h.html} />;
}
