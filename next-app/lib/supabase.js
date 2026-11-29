// lib/supabase.js
// Satu koneksi Supabase per aplikasi (dipakai ulang, tidak dibuat setiap kali).
// Di browser memakai jalur proxy /supabase, sama seperti versi HTML.

import { createClient } from '@supabase/supabase-js';

const kunci = (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || '').trim();
const urlLangsung = process.env.NEXT_PUBLIC_SUPABASE_URL || '';

export const sbSiap = Boolean(kunci && kunci.length >= 20 && urlLangsung);

let klien = null;

export function getSupabase() {
  if (!sbSiap) return null;
  if (klien) return klien;
  const alamat =
    typeof window !== 'undefined' ? window.location.origin + '/supabase' : urlLangsung;
  klien = createClient(alamat, kunci);
  return klien;
}
