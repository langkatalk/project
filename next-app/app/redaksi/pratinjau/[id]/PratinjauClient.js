'use client';

import '../../../styles/halaman-publik.css';
import '../../../styles/dashboard.css';
import { useEffect, useState } from 'react';
import { getSupabase } from '../../../../lib/supabase';

// Pembersihan isi di sisi browser (sama aturannya dengan halaman baca)
function bersihkan(html) {
  const doc = new DOMParser().parseFromString('<div>' + (html || '') + '</div>', 'text/html');
  const akar = doc.body.firstElementChild;
  if (!akar) return '';
  akar.querySelectorAll('script,style,object,embed,form,input,button,textarea,select,meta,link,base')
    .forEach((n) => n.remove());
  akar.querySelectorAll('iframe').forEach((f) => {
    const src = f.getAttribute('src') || '';
    if (!/^https:\/\/(www\.youtube(-nocookie)?\.com\/embed\/|www\.tiktok\.com\/embed\/|www\.instagram\.com\/|www\.facebook\.com\/plugins\/)/.test(src)) f.remove();
  });
  akar.querySelectorAll('*').forEach((el) => {
    Array.from(el.attributes).forEach((a) => {
      const n = a.name.toLowerCase();
      const v = a.value.trim().toLowerCase().replace(/\s/g, '');
      if (n.indexOf('on') === 0 || n === 'style') el.removeAttribute(a.name);
      else if (['href', 'src', 'action', 'formaction'].indexOf(n) !== -1 &&
        (v.indexOf('javascript:') === 0 || v.indexOf('data:text') === 0)) el.removeAttribute(a.name);
    });
  });
  return akar.innerHTML;
}

export default function PratinjauClient({ id }) {
  const [a, setA] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    (async () => {
      const sb = getSupabase();
      if (!sb) return setErr('Koneksi ke database belum siap.');
      const r = await sb.from('articles')
        .select('id,title,status,category,description,cover_url,cover_caption,body,author_name,published_at,tags')
        .eq('id', id)
        .maybeSingle();
      if (r.error || !r.data) return setErr('Naskah tidak ditemukan atau kamu tidak punya akses.');
      setA(r.data);
    })();
  }, [id]);

  if (err) return <main className="hp-utama"><section className="rd-kotak"><p className="rd-err">{err}</p></section></main>;
  if (!a) return <main className="hp-utama"><p className="rd-kotak-kosong">Memuat pratinjau…</p></main>;

  const tanggal = a.published_at
    ? new Date(a.published_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' })
    : '';

  return (
    <main className="hp-utama">
      <div className="rd-catatan" style={{ marginBottom: 12 }}>
        Pratinjau naskah. Status saat ini: <b>{a.status}</b>. Ini belum tampil untuk publik.
      </div>
      <article className="hp-kartu">
        <p className="pc-label">{(a.category || 'Umum').toUpperCase()}</p>
        <h1 className="hp-judul">{a.title || '(Tanpa judul)'}</h1>
        <p className="pc-sub">Oleh {a.author_name || 'Redaksi'}{tanggal ? ' • ' + tanggal : ''}</p>
        {a.cover_url && (
          <figure style={{ margin: '12px 0' }}>
            <img src={a.cover_url} alt={a.title || ''} style={{ width: '100%', height: 'auto', borderRadius: 14 }} />
            {a.cover_caption && <figcaption className="pc-sub">{a.cover_caption}</figcaption>}
          </figure>
        )}
        <div className="hp-isi" dangerouslySetInnerHTML={{ __html: bersihkan(a.body) }} />
        {a.tags && a.tags.length > 0 && <p className="pc-sub">{a.tags.map((t) => '#' + t).join(' ')}</p>}
      </article>
    </main>
  );
}
