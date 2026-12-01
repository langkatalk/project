import { getSupabase } from '../../../lib/supabase';

export const revalidate = 300;

const SITUS = 'https://langkatalk.my.id';

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}

export async function GET() {
  let items = '';
  const sb = getSupabase();
  if (sb) {
    const iso = new Date().toISOString();
    const r = await sb.from('articles')
      .select('id,slug,title,description,category,author_name,published_at')
      .eq('status', 'terbit')
      .is('deleted_at', null)
      .or('scheduled_at.is.null,scheduled_at.lte.' + iso)
      .order('published_at', { ascending: false })
      .limit(30);

    items = (r.data || []).map((a) => {
      const url = SITUS + '/baca/' + encodeURIComponent(a.slug || a.id);
      const tanggal = a.published_at ? new Date(a.published_at).toUTCString() : '';
      return '<item>' +
        '<title>' + esc(a.title) + '</title>' +
        '<link>' + url + '</link>' +
        '<guid isPermaLink="true">' + url + '</guid>' +
        '<description>' + esc(a.description) + '</description>' +
        '<category>' + esc(a.category) + '</category>' +
        '<author>' + esc(a.author_name) + '</author>' +
        '<pubDate>' + tanggal + '</pubDate>' +
        '</item>';
    }).join('');
  }

  const xml = '<?xml version="1.0" encoding="UTF-8"?>' +
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>' +
    '<title>Langkatalk</title>' +
    '<link>' + SITUS + '</link>' +
    '<description>Menghubungkan Cerita Langkat</description>' +
    '<language>id-ID</language>' +
    '<atom:link href="' + SITUS + '/api/rss" rel="self" type="application/rss+xml"/>' +
    items +
    '</channel></rss>';

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
    },
  });
}
