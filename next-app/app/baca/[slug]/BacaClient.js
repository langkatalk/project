'use client';

// Bagian interaktif halaman baca: suka, simpan, komentar dan bagikan (jendela kaca), dan kunjungan.

import { useEffect, useState } from 'react';
import { getSupabase } from '../../../lib/supabase';

const REGEX_EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const JEDA_MS = 30000;

const IKON = {
  hati: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z"/></svg>',
  komen: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 8.6 8.6 0 0 1-3.7-.8L3 21l1.9-5.1A8.4 8.4 0 1 1 21 11.5z"/></svg>',
  kirim: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4 20-7z"/></svg>',
  simpan: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>',
};

function ambilLokal(k) {
  try { return JSON.parse(localStorage.getItem(k) || '[]'); } catch (e) { return []; }
}

function idPerangkat() {
  let id = localStorage.getItem('lk_device_id');
  if (!id) {
    id = window.crypto && crypto.randomUUID
      ? crypto.randomUUID()
      : 'dev-' + Date.now() + '-' + Math.random().toString(36).slice(2, 10);
    localStorage.setItem('lk_device_id', id);
  }
  return id;
}

export default function BacaClient({ artikel, html, menit, terkait, tags, tanggal }) {
  const id = artikel.id;
  const tautan = typeof window !== 'undefined'
    ? window.location.origin + '/baca/' + encodeURIComponent(artikel.slug || id)
    : '';

  const [suka, setSuka] = useState(false);
  const [jumlahSuka, setJumlahSuka] = useState(artikel.like_count || 0);
  const [simpan, setSimpan] = useState(false);
  const [komen, setKomen] = useState(null);
  const [panel, setPanel] = useState(null); // null | 'komentar' | 'bagi'
  const [fk, setFk] = useState({ nama: '', email: '', isi: '', err: '', busy: false });
  const [toast, setToast] = useState('');

  useEffect(() => {
    setSuka(ambilLokal('lk_liked_ids').indexOf(id) !== -1);
    setSimpan(ambilLokal('lk_saved_ids').indexOf(id) !== -1);

    // Kunjungan dihitung sekali per jam per perangkat
    let cache = {};
    try { cache = JSON.parse(localStorage.getItem('lk_views') || '{}'); } catch (e) {}
    const sb0 = getSupabase();
    if (Date.now() - (cache[id] || 0) >= 3600000) {
      cache[id] = Date.now();
      localStorage.setItem('lk_views', JSON.stringify(cache));
      if (sb0) Promise.resolve(sb0.rpc('increment_view', { p_article_id: id })).catch(() => {});
    }

    if (!sb0) { setKomen([]); return; }
    sb0.from('public_comments')
      .select('guest_name,body,created_at')
      .eq('article_id', id)
      .order('created_at', { ascending: false })
      .limit(50)
      .then((r) => { setKomen(r.error ? 'gagal' : (r.data || [])); });
  }, [id]);

  // Tutup jendela dengan tombol Esc
  useEffect(() => {
    if (!panel) return;
    const esc = (e) => { if (e.key === 'Escape') setPanel(null); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [panel]);

  function tampilkan(p) {
    setToast(p);
    setTimeout(() => setToast(''), 2500);
  }

  function catatKejadian(jenis) {
    const sb = getSupabase();
    if (!sb) return;
    sb.from('kejadian').insert({
      jenis,
      target: '/baca/' + (artikel.slug || id),
      perangkat: idPerangkat(),
    }).then(() => {}, () => {});
  }

  function terapkanSuka(data) {
    const d = Array.isArray(data) ? data[0] : data;
    if (!d) return false;
    const on = !!d.disukai;
    setSuka(on);
    const n = ambilLokal('lk_liked_ids').filter((x) => x !== id);
    if (on) n.push(id);
    localStorage.setItem('lk_liked_ids', JSON.stringify(n));
    if (d.jumlah != null) setJumlahSuka(d.jumlah);
    return on;
  }

  async function tanganiSuka() {
    const sb = getSupabase();
    if (!sb) return tampilkan('Koneksi belum siap');
    const r = await sb.rpc('suka_berita', {
      p_article_id: id, p_device_id: idPerangkat(), p_nama: null, p_email: null,
    });
    if (r.error) return tampilkan('Gagal: ' + r.error.message);
    const on = terapkanSuka(r.data);
    tampilkan(on ? 'Berita disukai' : 'Suka dibatalkan');
    if (on) catatKejadian('suka');
  }

  function toggleSimpan() {
    const n = ambilLokal('lk_saved_ids');
    const on = n.indexOf(id) === -1;
    const hasil = on ? n.concat([id]) : n.filter((x) => x !== id);
    localStorage.setItem('lk_saved_ids', JSON.stringify(hasil));
    setSimpan(on);
    tampilkan(on ? 'Berita disimpan' : 'Dihapus dari daftar simpan');
  }

  function bagiKe(jenis) {
    catatKejadian('bagi');
    const judul = encodeURIComponent(artikel.title || '');
    const url = encodeURIComponent(tautan);
    if (jenis === 'salin') {
      if (navigator.clipboard) {
        navigator.clipboard.writeText(tautan).then(() => tampilkan('Tautan disalin'));
      } else {
        tampilkan(tautan);
      }
      return;
    }
    const alamat = {
      wa: 'https://wa.me/?text=' + judul + '%20' + url,
      fb: 'https://www.facebook.com/sharer/sharer.php?u=' + url,
      x: 'https://twitter.com/intent/tweet?text=' + judul + '&url=' + url,
    }[jenis];
    if (alamat) window.open(alamat, '_blank', 'noopener');
  }

  async function kirimKomentar(e) {
    e.preventDefault();
    const nama = fk.nama.trim();
    const email = fk.email.trim().toLowerCase();
    const isi = fk.isi.trim();

    let salah = '';
    if (nama.length < 3) salah = 'Nama minimal 3 huruf.';
    else if (!REGEX_EMAIL.test(email)) salah = 'Email belum benar.';
    else if (isi.length < 3) salah = 'Komentar minimal 3 karakter.';
    if (salah) return setFk((f) => ({ ...f, err: salah }));

    const kunciJeda = 'lk_cmt_rate_' + id;
    const sisa = JEDA_MS - (Date.now() - Number(localStorage.getItem(kunciJeda) || 0));
    if (sisa > 0) {
      return setFk((f) => ({ ...f, err: 'Tunggu ' + Math.ceil(sisa / 1000) + ' detik sebelum mengirim lagi.' }));
    }

    const sb = getSupabase();
    setFk((f) => ({ ...f, busy: true, err: '' }));
    const r = await sb.from('comments').insert({
      article_id: id,
      guest_name: nama,
      guest_email: email,
      body: isi,
      device_id: idPerangkat(),
      status: 'menunggu',
    });
    if (r.error) return setFk((f) => ({ ...f, busy: false, err: 'Komentar belum terkirim: ' + r.error.message }));

    localStorage.setItem(kunciJeda, String(Date.now()));
    setFk({ nama: '', email: '', isi: '', err: '', busy: false });
    tampilkan('Komentar terkirim, menunggu persetujuan redaksi');
  }

  return (
    <>
      <article className="bc-kartu">
        {artikel.cover_url && (
          <figure className="bc-cover">
            <div className="ig-media">
              <img className="ig-gambar" src={artikel.cover_url} alt={artikel.title} width={1200} height={600} fetchPriority="high" />
            </div>
            <figcaption className="bc-keterangan">{artikel.cover_caption || ''}</figcaption>
          </figure>
        )}

        <div className="bc-isi">
          <div className="bc-lencana">
            {artikel.is_breaking && <span className="lencana">BREAKING</span>}
            {artikel.is_exclusive && <span className="lencana">EKSKLUSIF</span>}
          </div>
          <h1 className="bc-judul">{artikel.title}</h1>
          <p className="bc-meta">
            <b>{artikel.author_name || 'Redaksi'}</b> • {artikel.category || 'Umum'} • {tanggal} • {menit} mnt baca
          </p>
          {artikel.source && <p className="bc-meta">Sumber: {artikel.source}</p>}
        </div>

        <div className="ig-aksi bc-aksi">
          <button type="button" className={'ig-ikon suka' + (suka ? ' aktif' : '')} onClick={tanganiSuka}
            aria-label="Suka" aria-pressed={suka} dangerouslySetInnerHTML={{ __html: IKON.hati }} />
          <button type="button" className="ig-ikon" onClick={() => setPanel('komentar')}
            aria-label="Komentar" dangerouslySetInnerHTML={{ __html: IKON.komen }} />
          <button type="button" className="ig-ikon" onClick={() => setPanel('bagi')}
            aria-label="Bagikan" dangerouslySetInnerHTML={{ __html: IKON.kirim }} />
          <button type="button" className={'ig-ikon ig-simpan' + (simpan ? ' aktif' : '')} onClick={toggleSimpan}
            aria-label="Simpan" dangerouslySetInnerHTML={{ __html: IKON.simpan }} />
        </div>
        <p className="ig-jumlah bc-jumlah"><span>{jumlahSuka}</span> suka</p>

        {/* Isi sudah dibersihkan di server (lib/sanitize.js) */}
        <div className="bc-tubuh" dangerouslySetInnerHTML={{ __html: html }} />

        {terkait && terkait.length > 0 && (
          <div className="bc-terkait">
            <h2 className="sh-judul">Berita terkait</h2>
            {terkait.map((x) => (
              <a key={x.id} className="bc-terkait-item" href={'/baca/' + encodeURIComponent(x.slug || x.id)}>
                {x.cover_url && <img src={x.cover_url} alt="" loading="lazy" />}
                <span>{x.title}</span>
              </a>
            ))}
          </div>
        )}
      </article>

      {tags && tags.length > 0 && (
        <div className="bt-tag">
          {tags.map((t) => <span key={t}>#{t}</span>)}
        </div>
      )}

      {panel === 'komentar' && (
        <div className="bi-latar" role="dialog" aria-modal="true" aria-label="Komentar"
          onClick={(e) => { if (e.target === e.currentTarget) setPanel(null); }}>
          <div className="bi-kaca">
            <div className="bi-atas">
              <h2>Komentar</h2>
              <button type="button" className="bi-tutup" onClick={() => setPanel(null)} aria-label="Tutup">✕</button>
            </div>

            <div className="bi-daftar">
              {komen === null && <p className="sh-catatan">Memuat komentar…</p>}
              {komen === 'gagal' && <p className="sh-catatan">Komentar belum bisa dimuat.</p>}
              {Array.isArray(komen) && komen.length === 0 && (
                <p className="sh-catatan">Belum ada komentar. Jadilah yang pertama.</p>
              )}
              {Array.isArray(komen) && komen.map((c, i) => (
                <div key={i} className="k-item">
                  <b>{c.guest_name}</b>
                  <small>{tanggalIndo(c.created_at)}</small>
                  <p>{c.body}</p>
                </div>
              ))}
            </div>

            {artikel.allow_comment === false ? (
              <p className="sh-catatan">Komentar ditutup untuk berita ini.</p>
            ) : (
              <form className="sh-form" onSubmit={kirimKomentar} noValidate>
                <label className="sh-label">Nama
                  <input type="text" autoComplete="name" placeholder="Nama kamu (minimal 3 huruf)"
                    value={fk.nama}
                    onChange={(e) => { const v = e.target.value; setFk((f) => ({ ...f, nama: v })); }} />
                </label>
                <label className="sh-label">Email
                  <input type="email" autoComplete="email" placeholder="nama@email.com"
                    value={fk.email}
                    onChange={(e) => { const v = e.target.value; setFk((f) => ({ ...f, email: v })); }} />
                </label>
                <label className="sh-label">Komentar
                  <textarea rows={3} maxLength={500} placeholder="Tulis komentar (3–500 karakter)"
                    value={fk.isi}
                    onChange={(e) => { const v = e.target.value; setFk((f) => ({ ...f, isi: v })); }} />
                </label>
                <p className="sh-catatan">Email tidak ditampilkan ke publik. Komentar tampil setelah disetujui redaksi.</p>
                <p className="sh-err">{fk.err}</p>
                <div className="sh-tombol">
                  <button type="submit" className="btn btn-utama" disabled={fk.busy}>Kirim komentar</button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {panel === 'bagi' && (
        <div className="bi-latar" role="dialog" aria-modal="true" aria-label="Bagikan"
          onClick={(e) => { if (e.target === e.currentTarget) setPanel(null); }}>
          <div className="bi-kaca bi-kecil">
            <div className="bi-atas">
              <h2>Bagikan berita</h2>
              <button type="button" className="bi-tutup" onClick={() => setPanel(null)} aria-label="Tutup">✕</button>
            </div>
            <div className="bi-bagi">
              <button type="button" onClick={() => bagiKe('salin')}>Salin tautan</button>
              <button type="button" onClick={() => bagiKe('wa')}>WhatsApp</button>
              <button type="button" onClick={() => bagiKe('fb')}>Facebook</button>
              <button type="button" onClick={() => bagiKe('x')}>X</button>
            </div>
          </div>
        </div>
      )}

      <div className={'lk-toast' + (toast ? ' on' : '')} role="status">{toast}</div>
    </>
  );
}

function tanggalIndo(d) {
  if (!d) return '';
  return new Date(d).toLocaleDateString('id-ID', {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta',
  });
}
