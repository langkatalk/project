import { getSupabase } from '../../../lib/supabase';

const SITUS = 'https://langkatalk.my.id';

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}

export async function GET(request) {
  const s = new URL(request.url).searchParams.get('s') || '';
  const sb = getSupabase();

  let a = null;
  if (sb && s) {
    const iso = new Date().toISOString();
    const dasar = sb.from('articles')
      .select('title,slug,id,description,cover_url')
      .eq('status', 'terbit')
      .is('deleted_at', null)
      .or('scheduled_at.is.null,scheduled_at.lte.' + iso);
    const r = /^\d+$/.test(s)
      ? await dasar.eq('id', Number(s)).maybeSingle()
      : await dasar.eq('slug', s).maybeSingle();
    a = r.data || null;
  }

  if (!a) {
    return new Response(
      '<!doctype html><html lang="id"><meta charset="utf-8"><title>Berita tidak ditemukan – Langkatalk</title><p>Berita tidak ditemukan.</p></html>',
      { status: 404, headers: { 'Content-Type': 'text/html; charset=utf-8' } },
    );
  }

  const tujuan = '/baca/' + encodeURIComponent(a.slug || a.id);
  const url = SITUS + tujuan;
  const deskripsi = (a.description || '').slice(0, 160);
  const gambar = a.cover_url || SITUS + '/favicon.png';

  const html = '<!doctype html><html lang="id"><head><meta charset="utf-8">' +
    '<title>' + esc(a.title) + ' – Langkatalk</title>' +
    '<meta name="description" content="' + esc(deskripsi) + '">' +
    '<meta property="og:title" content="' + esc(a.title) + '">' +
    '<meta property="og:description" content="' + esc(deskripsi) + '">' +
    '<meta property="og:image" content="' + esc(gambar) + '">' +
    '<meta property="og:url" content="' + esc(url) + '">' +
    '<meta property="og:type" content="article">' +
    '<meta property="og:site_name" content="Langkatalk">' +
    '<meta name="twitter:card" content="summary_large_image">' +
    '<link rel="canonical" href="' + esc(url) + '">' +
    '<meta http-equiv="refresh" content="0;url=' + esc(tujuan) + '">' +
    '</head><body>' +
    '<a href="' + esc(tujuan) + '">Lanjut ke berita</a>' +
    '<script>location.replace(' + JSON.stringify(tujuan) + ');</script>' +
    '</body></html>';

  return new Response(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
    },
  });
}
