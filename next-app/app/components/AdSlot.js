'use client';

// Satu slot iklan. Data diambil dari tabel ads (sama seperti versi HTML).
// Kalau slot tidak aktif, atau Google tidak mengisi iklan, tidak ada yang tampil.

import { useEffect, useRef, useState } from 'react';
import { getSupabase } from '../../lib/supabase';

const LUAR = ['banner_atas', 'banner_bawah', 'google_atas'];

let cacheIklan = null;
let janjiIklan = null;

export function muatIklan() {
  if (!janjiIklan) {
    janjiIklan = (async () => {
      const sb = getSupabase();
      if (!sb) return {};
      const r = await sb.from('ads')
        .select('slot,ad_type,title,image_url,link_url,adsense_client,adsense_slot_id')
        .eq('is_active', true);
      const m = {};
      (r.data || []).forEach((x) => { m[x.slot] = x; });
      cacheIklan = m;
      return m;
    })();
  }
  return janjiIklan;
}

function pasangScriptAdsense(client) {
  if (document.getElementById('adsense-js')) return;
  const s = document.createElement('script');
  s.id = 'adsense-js';
  s.async = true;
  s.crossOrigin = 'anonymous';
  s.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + encodeURIComponent(client);
  document.head.appendChild(s);
}

export default function AdSlot({ slot }) {
  const [s, setS] = useState(cacheIklan ? cacheIklan[slot] || null : undefined);
  const [gagal, setGagal] = useState(false);
  const insRef = useRef(null);

  useEffect(() => {
    let batal = false;
    muatIklan().then((m) => { if (!batal) setS(m[slot] || null); });
    return () => { batal = true; };
  }, [slot]);

  useEffect(() => {
    if (!s || s.ad_type !== 'adsense' || !s.adsense_client) return;
    pasangScriptAdsense(s.adsense_client);
    try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch (e) {}

    // Kalau Google tidak mengisi dalam 4 detik, sembunyikan kotaknya
    const t = setTimeout(() => {
      const el = insRef.current;
      if (!el) return;
      const st = el.getAttribute('data-ad-status');
      if (st === 'unfilled' || (st !== 'filled' && el.offsetHeight < 10)) setGagal(true);
    }, 4000);
    return () => clearTimeout(t);
  }, [s]);

  if (!s || gagal) return null;

  const luar = LUAR.includes(slot) ? ' ad-luar' : '';

  if (s.ad_type === 'adsense') {
    if (!s.adsense_client || !s.adsense_slot_id) return null;
    return (
      <div className={'ad-slot ad-google' + luar} data-ad-slot={slot}>
        <span className="ad-badge">Iklan</span>
        <ins
          ref={insRef}
          className="adsbygoogle"
          style={{ display: 'block' }}
          data-ad-client={s.adsense_client}
          data-ad-slot={s.adsense_slot_id}
          data-ad-format="auto"
          data-full-width-responsive="true"
        />
      </div>
    );
  }

  if (!s.image_url) return null;

  const rasio = slot.indexOf('banner') === 0 ? 'ad-4-1' : 'ad-2-1';
  const tinggi = rasio === 'ad-4-1' ? 300 : 600;
  const gambar = (
    <img
      src={s.image_url}
      alt={s.title || 'Iklan Langkatalk'}
      width={1200}
      height={tinggi}
      loading="lazy"
      decoding="async"
    />
  );
  const aman = s.link_url && /^https:\/\//i.test(s.link_url);

  return (
    <div className={'ad-slot ' + rasio + luar} data-ad-slot={slot}>
      <span className="ad-badge">Iklan</span>
      {aman
        ? <a className="ad-manual" href={s.link_url} target="_blank" rel="noopener sponsored">{gambar}</a>
        : <div className="ad-manual">{gambar}</div>}
    </div>
  );
}
