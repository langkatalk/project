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
    Object.keys(cache).forEach((k) => { if (sekarang - cache[k] >= JEDA_MS) delete cache[k]; });
    localStorage.setItem('lk_track', JSON.stringify(cache));
    return true;
  } catch {
    return true;
  }
}

function jenisPerangkat() {
  const ua = navigator.userAgent || '';
  if (/iPad|Tablet/i.test(ua)) return 'tablet';
  if (/Mobi|Android|iPhone/i.test(ua)) return 'hp';
  return 'desktop';
}

function kategoriHost(host) {
  if (/google\./.test(host)) return 'google';
  if (/facebook\.com|fb\.com|fb\.me/.test(host)) return 'facebook';
  if (/instagram\.com/.test(host)) return 'instagram';
  if (/threads\.net/.test(host)) return 'threads';
  if (/whatsapp\.com|wa\.me/.test(host)) return 'whatsapp';
  if (/twitter\.com|x\.com|t\.co/.test(host)) return 'x';
  if (/tiktok\.com/.test(host)) return 'tiktok';
  if (/youtube\.com|youtu\.be/.test(host)) return 'youtube';
  if (/bing\.com|yahoo\.com|duckduckgo\.com/.test(host)) return 'pencarian-lain';
  return host.slice(0, 60);
}

// Sumber kunjungan: dari tautan utm, lalu dari halaman asal (referrer).
// Perpindahan halaman di dalam situs memakai sumber yang sama dengan awal kunjungan.
function sumberKunjungan() {
  const simpan = (s) => { try { sessionStorage.setItem('lk_sumber', s); } catch {} return s; };
  const ambil = () => { try { return sessionStorage.getItem('lk_sumber') || 'langsung'; } catch { return 'langsung'; } };
  try {
    const utm = new URL(window.location.href).searchParams.get('utm_source');
    if (utm) return simpan(utm.toLowerCase().slice(0, 40));
  } catch {}
  const ref = document.referrer;
  if (!ref) return ambil();
  let host = '';
  try { host = new URL(ref).hostname.replace(/^www\./, ''); } catch { return simpan('lainnya'); }
  const sendiri = window.location.hostname.replace(/^www\./, '');
  if (host === sendiri) return ambil();
  return simpan(kategoriHost(host));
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
      const sumber = sumberKunjungan();
      const jenis_perangkat = jenisPerangkat();

      if (bolehCatat('kunjungan:' + path)) {
        await sb.from('kejadian').insert({ jenis: 'kunjungan', target: path, perangkat, sumber, jenis_perangkat });
      }
      if (path.startsWith('/baca/') && bolehCatat('baca:' + path)) {
        await sb.from('kejadian').insert({ jenis: 'baca_artikel', target: path, perangkat, sumber, jenis_perangkat });
      }
    })();
    return () => { batal = true; };
  }, [path]);

  return null;
}
