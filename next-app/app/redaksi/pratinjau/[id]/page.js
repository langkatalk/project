import PratinjauClient from './PratinjauClient';

export const metadata = {
  title: 'Pratinjau – Ruang Redaksi',
  robots: { index: false, follow: false },
};

export default async function Halaman({ params }) {
  const { id } = await params;
  return <PratinjauClient id={id} />;
}
