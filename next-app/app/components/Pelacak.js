'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { getSupabase } from '../../lib/supabase';

const JEDA_MS = 3600000; // satu jam per halaman per perangkat
const POLA_BOT = /bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit|pingdom|uptime|monitor|curl|wget|python|java\//i;

function idPerangkat() {
  try {
    let id = localStorage.getItem('lk_device_id');
    if (!id) {
      id = (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36));
      localStorage.setItem('lk_device_id', id);
    }
    return id;
  } catch {
    return null;
  }
}

// Mengembalikan true kalau halaman ini belum dicatat dalam satu jam terakhir, lalu menandainya
function bolehCatat(kunci) {
  try {
    const cache = JSON.parse(localStorage.getItem('lk_track') || '{}');
    const sekarang = Date.now();
    if (sekarang - (cache[kunci] || 0) < JEDA_MS) return false;
    cache[kunci] = sekarang;
    // Buang catatan yang sudah lebih dari satu jam supaya penyimpanan tidak membengkak
    Object.keys(cache).forEach((k) => { if (sekarang - cache[k] >= JEDA_MS) delete cache[k]; });
    localStorage.setItem('lk_track', JSON.stringify(cache));
    return true;
  } catch {
    return true;
  }
}

export default function Pelacak() {
  const path = usePathname();

  useEffect(() => {
    if (!path || path.startsWith('/redaksi') || path.startsWith('/tulis') || path.startsWith('/profil')) return;
    if (navigator.webdriver || POLA_BOT.test(navigator.userAgent || '')) return;
    let batal = false;
    (async () => {
      const sb = getSupabase();
      if (!sb) return;
      const { data } = await sb.auth.getSession();
      if (batal || data?.session) return; // pengguna yang login tidak dihitung
      const perangkat = idPerangkat();

      if (bolehCatat('kunjungan:' + path)) {
        await sb.from('kejadian').insert({ jenis: 'kunjungan', target: path, perangkat });
      }
      if (path.startsWith('/baca/') && bolehCatat('baca:' + path)) {
        await sb.from('kejadian').insert({ jenis: 'baca_artikel', target: path, perangkat });
      }
    })();
    return () => { batal = true; };
  }, [path]);

  return null;
}
