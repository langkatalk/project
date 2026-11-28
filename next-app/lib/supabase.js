import { createClient } from '@supabase/supabase-js';

const kunci = (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || '').trim();
const urlLangsung = process.env.NEXT_PUBLIC_SUPABASE_URL || '';

function alamatSupabase() {
  if (typeof window !== 'undefined') {
    return window.location.origin + '/supabase';
  }
  return urlLangsung;
}

export const sbSiap = Boolean(kunci && kunci.length >= 20 && urlLangsung);

export function getSupabase() {
  if (!sbSiap) return null;
  return createClient(alamatSupabase(), kunci);
}
