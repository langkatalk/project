// lib/berita.js
// Query berita yang sama dengan js/feed.js versi HTML. Dipakai server dan browser.

export const UKURAN = 10;

export const KATEGORI_CADANGAN = [
  'Investigasi', 'Ruang Gelap', 'Politik', 'Panggung', 'Ekonomi Gelap', 'Opini', 'Kilas Info',
];

export const KOLOM =
  'id,title,slug,category,description,cover_url,cover_caption,author_id,author_name,published_at,like_count,comment_count,is_exclusive,is_breaking';

export function terbitQuery(sb) {
  return sb
    .from('articles')
    .select(KOLOM)
    .eq('status', 'terbit')
    .eq('is_pin', false)
    .is('deleted_at', null)
    .or('scheduled_at.is.null,scheduled_at.lte.' + new Date().toISOString())
    .order('published_at', { ascending: false });
}

// Zona waktu dikunci ke Asia/Jakarta supaya tanggal di server dan browser sama (tidak error hydration)
export function tanggalIndo(d) {
  if (!d) return '';
  return new Date(d).toLocaleDateString('id-ID', {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta',
  });
}

export async function ambilFotoPenulis(sb, data) {
  const peta = {};
  const ids = [...new Set(data.map((a) => a.author_id).filter(Boolean))];
  if (!ids.length) return peta;
  const r = await sb.from('public_penulis').select('id,avatar_url').in('id', ids);
  if (!r.error && r.data) {
    r.data.forEach((p) => { peta[p.id] = p.avatar_url || ''; });
  }
  return peta;
}
