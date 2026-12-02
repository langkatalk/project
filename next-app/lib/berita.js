// lib/berita.js
// Query berita. Dipakai server dan browser.

export const UKURAN = 10;

export const KATEGORI_CADANGAN = [
  'Investigasi', 'Ruang Gelap', 'Politik', 'Panggung', 'Ekonomi Gelap', 'Opini', 'Kilas Info',
];

export const KOLOM =
  'id,title,slug,category,description,cover_url,cover_caption,author_id,author_name,published_at,like_count,comment_count,is_exclusive,is_breaking';

export const KOLOM_BACA =
  'id,title,slug,category,body,description,source,author_name,published_at,cover_url,cover_caption,meta_title,meta_description,related_ids,status,is_exclusive,is_breaking,allow_comment,like_count,comment_count,tags';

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

// Satu artikel untuk halaman baca. kunci = slug, atau id jika angka.
export async function getArtikelBaca(sb, kunci) {
  const dasar = sb
    .from('articles')
    .select(KOLOM_BACA)
    .eq('status', 'terbit')
    .is('deleted_at', null)
    .or('scheduled_at.is.null,scheduled_at.lte.' + new Date().toISOString());

  const r = /^\d+$/.test(String(kunci))
    ? await dasar.eq('id', Number(kunci)).maybeSingle()
    : await dasar.eq('slug', kunci).maybeSingle();

  if (r.error || !r.data) return null;
  return r.data;
}

// Sidebar halaman baca: breaking, terpopuler 7 hari, komentar terbaru
export async function getSidebar(sb) {
  const iso = new Date().toISOString();
  const batas7 = new Date(Date.now() - 7 * 86400000).toISOString();
  const kolom = 'id,title,slug,cover_url';

  const [b, p, k] = await Promise.all([
    sb.from('articles').select(kolom)
      .eq('status', 'terbit').eq('is_breaking', true).is('deleted_at', null)
      .not('breaking_urutan', 'is', null)
      .or('scheduled_at.is.null,scheduled_at.lte.' + iso)
      .order('breaking_urutan', { ascending: true }).limit(5),
    sb.from('articles').select(kolom + ',view_count')
      .eq('status', 'terbit').is('deleted_at', null)
      .gte('published_at', batas7)
      .or('scheduled_at.is.null,scheduled_at.lte.' + iso)
      .order('view_count', { ascending: false })
      .order('published_at', { ascending: false }).limit(10),
    sb.from('public_comments').select('article_id,guest_name,body,created_at')
      .order('created_at', { ascending: false }).limit(6),
  ]);

  let breaking = b.data || [];
  if (!breaking.length) {
    const r = await sb.from('articles').select(kolom)
      .eq('status', 'terbit').is('deleted_at', null)
      .or('scheduled_at.is.null,scheduled_at.lte.' + iso)
      .order('published_at', { ascending: false }).limit(5);
    breaking = r.data || [];
  }

  return { breaking, populer: p.data || [], komentar: k.data || [] };
}

export async function getKategoriNames(sb) {
  const r = await sb.from('categories').select('name').order('sort', { ascending: true });
  if (r.error || !r.data || !r.data.length) return KATEGORI_CADANGAN;
  return r.data.map((x) => x.name);
}
