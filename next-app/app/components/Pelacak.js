'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { getSupabase } from '../../lib/supabase';

function idPerangkat() {
  try {
    let id = localStorage.getItem('lk_perangkat');
    if (!id) {
      id = (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36));
      localStorage.setItem('lk_perangkat', id);
    }
    return id;
  } catch {
    return null;
  }
}

export default function Pelacak() {
  const path = usePathname();

  useEffect(() => {
    if (!path || path.startsWith('/redaksi') || path.startsWith('/tulis') || path.startsWith('/profil')) return;
    let batal = false;
    (async () => {
      const sb = getSupabase();
      if (!sb) return;
      const { data } = await sb.auth.getSession();
      if (batal || data?.session) return; // pengguna yang login tidak dihitung
      const perangkat = idPerangkat();
      await sb.from('kejadian').insert({ jenis: 'kunjungan', target: path, perangkat });
      if (path.startsWith('/baca/')) {
        await sb.from('kejadian').insert({ jenis: 'baca_artikel', target: path, perangkat });
      }
    })();
    return () => { batal = true; };
  }, [path]);

  return null;
}
