'use client';

// Pencarian: tombol kaca di header, panel dari atas. Ctrl+K untuk membuka, Esc untuk menutup.

import { useEffect, useRef, useState } from 'react';
import { getSupabase } from '../../lib/supabase';

function bersihkanKata(s) {
  return String(s || '').replace(/[(),*%_\\]/g, ' ').replace(/\s+/g, ' ').trim();
}

function tanggal(d) {
  return d ? new Date(d).toLocaleDateString('id-ID', {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta',
  }) : '';
}

export default function Cari() {
  const [buka, setBuka] = useState(false);
  const [kata, setKata] = useState('');
  const [hasil, setHasil] = useState(null); // null | { info } | { data }
  const [sibuk, setSibuk] = useState(false);
  const inputRef = useRef(null);
  const timerRef = useRef(null);
  const nomorRef = useRef(0);

  useEffect(() => {
    function tombol(e) {
      if (e.key === 'Escape') setBuka(false);
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setBuka(true);
      }
    }
    document.addEventListener('keydown', tombol);
    return () => document.removeEventListener('keydown', tombol);
  }, []);

  useEffect(() => {
    if (buka) setTimeout(() => inputRef.current && inputRef.current.focus(), 180);
  }, [buka]);

  async function cari(teks) {
    const k = bersihkanKata(teks);
    const id = ++nomorRef.current;
    if (k.length < 2) {
      setHasil({ info: 'Ketik minimal 2 huruf untuk mencari.' });
      return;
    }
    const sb = getSupabase();
    if (!sb) return;

    setSibuk(true);
    const r = await sb.from('articles')
      .select('id,title,slug,category,cover_url,published_at')
      .eq('status', 'terbit')
      .is('deleted_at', null)
      .or('scheduled_at.is.null,scheduled_at.lte.' + new Date().toISOString())
      .or('title.ilike.*' + k + '*,description.ilike.*' + k + '*')
      .order('published_at', { ascending: false })
      .limit(12);

    if (id !== nomorRef.current) return;
    setSibuk(false);

    if (r.error) return setHasil({ info: 'Pencarian belum bisa dilakukan. Coba lagi.' });
    const data = r.data || [];
    if (!data.length) return setHasil({ info: 'Tidak ada berita untuk “' + k + '”.' });
    setHasil({ data });
  }

  function ubah(e) {
    const v = e.target.value;
    setKata(v);
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => cari(v), 280);
  }

  return (
    <>
      <button
        type="button"
        className="cari-btn"
        aria-label="Cari berita"
        onClick={() => setBuka(true)}
      >
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor"
          strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" />
        </svg>
      </button>

      <div
        className={'cari-panel' + (buka ? ' on' : '')}
        role="dialog"
        aria-modal="true"
        aria-label="Cari berita"
        onClick={(e) => { if (e.target === e.currentTarget) setBuka(false); }}
      >
        <div className="cari-kaca">
          <div className="cari-baris">
            <input
              ref={inputRef}
              type="search"
              autoComplete="off"
              placeholder="Cari judul, isi, atau kata kunci…"
              aria-label="Kata kunci"
              value={kata}
              onChange={ubah}
            />
            <button type="button" className="cari-tutup" aria-label="Tutup" onClick={() => setBuka(false)}>✕</button>
          </div>
          <div className="cari-hasil" aria-live="polite" onClick={() => setBuka(false)}>
            {sibuk && (
              <div className="cari-kerangka"><span /><span /><span /></div>
            )}
            {!sibuk && hasil && hasil.info && <p className="cari-info">{hasil.info}</p>}
            {!sibuk && hasil && hasil.data && hasil.data.map((a) => (
              <a key={a.id} className="cari-item" href={'/baca/' + encodeURIComponent(a.slug || a.id)}>
                {a.cover_url
                  ? <img src={a.cover_url} alt="" loading="lazy" decoding="async" />
                  : <span className="cari-ph" />}
                <span className="cari-teks">
                  <b>{a.title}</b>
                  <small>{a.category || 'Umum'} • {tanggal(a.published_at)}</small>
                </span>
              </a>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
