import { getSupabase } from '../lib/supabase';

const SITUS = 'https://langkatalk.my.id';

export default async function sitemap() {
  const statis = ['', '/pantau-cuaca', '/pantau-pembangunan', '/tentang', '/masthead', '/privasi', '/pedoman']
    .map((p) => ({
      url: SITUS + p,
      lastModified: new Date(),
      changeFrequency: p === '' ? 'hourly' : 'daily',
      priority: p === '' ? 1 : 0.6,
    }));

  let kategori = [];
  let berita = [];
  const sb = getSupabase();
  if (sb) {
    const iso = new Date().toISOString();
    const [a, k] = await Promise.all([
      sb.from('articles')
        .select('id,slug,published_at')
        .eq('status', 'terbit')
        .is('deleted_at', null)
        .eq('is_pin', false)
        .or('scheduled_at.is.null,scheduled_at.lte.' + iso)
        .order('published_at', { ascending: false })
        .limit(5000),
      sb.from('categories').select('name'),
    ]);

    kategori = (k.data || []).map((x) => ({
      url: SITUS + '/kategori/' + encodeURIComponent(x.name),
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 0.5,
    }));

    berita = (a.data || []).map((x) => ({
      url: SITUS + '/baca/' + encodeURIComponent(x.slug || x.id),
      lastModified: x.published_at ? new Date(x.published_at) : new Date(),
      changeFrequency: 'weekly',
      priority: 0.8,
    }));
  }

  return [...statis, ...kategori, ...berita];
}
