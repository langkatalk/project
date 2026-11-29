import { redirect } from 'next/navigation';

export default async function Halaman({ searchParams }) {
  const sp = await searchParams;
  if (sp && sp.s) redirect('/baca/' + encodeURIComponent(sp.s));
  redirect('/');
}
