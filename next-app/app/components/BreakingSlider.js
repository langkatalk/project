'use client';

// Breaking news: tiga berita di atas feed. Di HP berputar tiap 5 detik. Di PC tampil diam.

import { useEffect, useRef, useState } from 'react';
import { getSupabase } from '../../lib/supabase';

export default function BreakingSlider() {
  const [data, setData] = useState([]);
  const [indeks, setIndeks] = useState(0);
  const trackRef = useRef(null);
  const indeksRef = useRef(0);
  const hoverRef = useRef(false);

  useEffect(() => {
    let batal = false;
    (async () => {
      const sb = getSupabase();
      if (!sb) return;
      const iso = new Date().toISOString();
      const kolom = 'id,title,slug,description,cover_url,category,breaking_urutan,published_at';

      const rb = await sb.from('articles')
        .select(kolom)
        .eq('status', 'terbit')
        .eq('is_breaking', true)
        .is('deleted_at', null)
        .not('breaking_urutan', 'is', null)
        .or('scheduled_at.is.null,scheduled_at.lte.' + iso)
        .order('breaking_urutan', { ascending: true })
        .limit(3);

      const hasil = (!rb.error && rb.data) ? rb.data.slice(0, 3) : [];

      if (hasil.length < 3) {
        const rt = await sb.from('articles')
          .select(kolom)
          .eq('status', 'terbit')
          .eq('is_pin', false)
          .is('deleted_at', null)
          .or('scheduled_at.is.null,scheduled_at.lte.' + iso)
          .order('published_at', { ascending: false })
          .limit(8);
        if (!rt.error && rt.data) {
          const ada = new Set(hasil.map((a) => a.id));
          rt.data.forEach((a) => {
            if (hasil.length < 3 && !ada.has(a.id)) { hasil.push(a); ada.add(a.id); }
          });
        }
      }
      if (!batal) setData(hasil);
    })();
    return () => { batal = true; };
  }, []);

  function ke(n) {
    const t = trackRef.current;
    if (t) t.scrollTo({ left: n * t.clientWidth, behavior: 'smooth' });
    indeksRef.current = n;
    setIndeks(n);
  }

  function saatGeser() {
    const t = trackRef.current;
    if (!t) return;
    const n = Math.round(t.scrollLeft / Math.max(1, t.clientWidth));
    const c = Math.min(Math.max(n, 0), data.length - 1);
    if (c !== indeksRef.current) { indeksRef.current = c; setIndeks(c); }
  }

  // Putar otomatis hanya di layar kecil dan saat kursor/jari tidak sedang di atasnya
  useEffect(() => {
    if (data.length < 2) return;
    if (window.matchMedia('(min-width: 1024px)').matches) return;
    const timer = setInterval(() => {
      if (hoverRef.current) return;
      ke((indeksRef.current + 1) % data.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [data.length]);

  if (!data.length) return null;

  return (
    <section
      className="lk-breaking"
      aria-label="Breaking news"
      onPointerEnter={() => { hoverRef.current = true; }}
      onPointerLeave={() => { hoverRef.current = false; }}
    >
      <span className="lk-bk-label">BREAKING NEWS</span>
      <div className="lk-bk-track" ref={trackRef} onScroll={saatGeser}>
        {data.map((a) => (
          <a key={a.id} className="lk-bk-slide" href={'/baca/' + encodeURIComponent(a.slug || a.id)}>
            {a.cover_url && (
              <img src={a.cover_url} alt={a.title} width={1200} height={600} decoding="async" />
            )}
            <div className="lk-bk-isi">
              <span className="lk-bk-kat">{a.category || 'Berita'}</span>
              <h2>{a.title}</h2>
              {a.description && <p>{a.description}</p>}
            </div>
          </a>
        ))}
      </div>
      {data.length > 1 && (
        <div className="lk-bk-nav">
          {data.map((_, i) => (
            <button
              key={i}
              type="button"
              className={'lk-bk-dot' + (i === indeks ? ' on' : '')}
              onClick={() => ke(i)}
              aria-label={'Berita ' + (i + 1)}
            />
          ))}
        </div>
      )}
    </section>
  );
}
