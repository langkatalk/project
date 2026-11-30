// lib/zona.js
// Data Zona PIN untuk beranda: PIN aktif dari pengaturan, dan artikel yang ditandai PIN.

import { getSupabase } from './supabase';

export async function getZona() {
  const sb = getSupabase();
  if (!sb) return { pin: [], artikel: {} };

  const iso = new Date().toISOString();
  const [p, a] = await Promise.all([
    sb.from('pin_kartu').select('*').order('urutan', { ascending: true }),
    sb.from('articles')
      .select('id,title,slug,description,cover_url,pin_kunci,published_at')
      .eq('is_pin', true)
      .eq('status', 'terbit')
      .is('deleted_at', null)
      .or('scheduled_at.is.null,scheduled_at.lte.' + iso)
      .order('published_at', { ascending: false })
      .limit(50),
  ]);

  const sekarang = new Date();
  // Kartu cuaca belum ada di versi ini (menunggu halaman Pantau Cuaca)
  const pin = (p.data || []).filter((x) =>
    x.kunci !== 'cuaca' && x.aktif && (!x.berakhir_at || new Date(x.berakhir_at) > sekarang));

  const artikel = {};
  (a.data || []).forEach((x) => {
    if (x.pin_kunci && !artikel[x.pin_kunci]) artikel[x.pin_kunci] = x;
  });

  return { pin, artikel };
}
