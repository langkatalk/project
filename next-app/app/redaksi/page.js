import RedaksiClient from './RedaksiClient';

export const metadata = {
  title: 'Ruang Redaksi – Langkatalk',
  robots: { index: false, follow: false },
};

export default function Halaman() {
  return <RedaksiClient />;
}
