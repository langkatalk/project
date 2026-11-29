import TulisClient from './TulisClient';

export const metadata = {
  title: 'Tulis Berita – Langkatalk',
  robots: { index: false, follow: false },
};

export default function Halaman() {
  return <TulisClient />;
}
