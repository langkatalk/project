import { getSupabase } from './supabase';

export async function getHarga() {
  const sb = getSupabase();
  if (!sb) return { tanggal: null, items: [] };
  const r = await sb.from('harga_pangan')
    .select('variant_id,komoditas,harga,harga_sebelumnya,satuan,tanggal')
    .order('komoditas', { ascending: true })
    .limit(500);
  if (r.error || !r.data) return { tanggal: null, items: [] };
  const tanggal = r.data.reduce((m, x) => (!m || x.tanggal > m ? x.tanggal : m), null);
  return { tanggal, items: r.data };
}
