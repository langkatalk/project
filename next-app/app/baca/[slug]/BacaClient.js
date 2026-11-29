'use client';

// Bagian interaktif halaman baca: suka, simpan, bagikan, komentar, dan kunjungan.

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

  const [suka, setSuka] = useState(false);
  const [jumlahSuka, setJumlahSuka] = useState(artikel.like_count || 0);
  const [simpan, setSimpan] = useState(false);
  const [komen, setKomen] = useState(null); // null = memuat, 'gagal', atau daftar
  const [formSuka, setFormSuka] = useState(null); // null atau { nama, email, err, busy }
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

    if (!sb0) {
      setKomen([]);
      return;
    }
    sb0.from('public_comments')
      .select('guest_name,body,created_at')
      .eq('article_id', id)
      .order('created_at', { ascending: false })
      .limit(50)
      .then((r) => { setKomen(r.error ? 'gagal' : (r.data || [])); });
  }, [id]);

  function tampilkan(p) {
    setToast(p);
    setTimeout(() => setToast(''), 2500);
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

    if (suka) {
      const r = await sb.rpc('suka_berita', {
        p_article_id: id, p_device_id: idPerangkat(), p_nama: null, p_email: null,
      });
      if (!r.error) {
        terapkanSuka(r.data);
        tampilkan('Suka dibatalkan');
        return;
      }
      if (!/Nama|Email/i.test(r.error.message)) return tampilkan('Gagal: ' + r.error.message);
    }
    setFormSuka({ nama: '', email: '', err: '', busy: false });
  }

  async function kirimSuka(e) {
    e.preventDefault();
    const nama = formSuka.nama.trim();
    const email = formSuka.email.trim().toLowerCase();
    if (nama.length < 3) return setFormSuka((f) => ({ ...f, err: 'Nama minimal 3 huruf.' }));
    if (!REGEX_EMAIL.test(email)) return setFormSuka((f) => ({ ...f, err: 'Email belum benar.' }));

    const sb = getSupabase();
    setFormSuka((f) => ({ ...f, busy: true, err: '' }));
    const r = await sb.rpc('suka_berita', {
      p_article_id: id, p_device_id: idPerangkat(), p_nama: nama, p_email: email,
    });
    if (r.error) return setFormSuka((f) => ({ ...f, busy: false, err: r.error.message }));

    const on = terapkanSuka(r.data);
    setFormSuka(null);
    tampilkan(on ? 'Berita disukai' : 'Suka dibatalkan');
  }

  function toggleSimpan() {
    const n = ambilLokal('lk_saved_ids');
    const on = n.indexOf(id) === -1;
    const hasil = on ? n.concat([id]) : n.filter((x) => x !== id);
    localStorage.setItem('lk_saved_ids', JSON.stringify(hasil));
    setSimpan(on);
    tampilkan(on ? 'Berita disimpan' : 'Dihapus dari daftar simpan');
  }

  function bagi() {
    const url = window.location.origin + '/api/berita?s=' + encodeURIComponent(artikel.slug || id);
    if (navigator.share) {
      navigator.share({ title: artikel.title, url }).catch(() => {});
      return;
    }
    if (navigator.clipboard) {
      navigator.clipboard.writeText(url).then(() => tampilkan('Tautan disalin'));
    } else {
      tampilkan(url);
    }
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
          <button type="button" className="ig-ikon"
            onClick={() => document.getElementById('bagianKomentar').scrollIntoView({ behavior: 'smooth' })}
            aria-label="Komentar" dangerouslySetInnerHTML={{ __html: IKON.komen }} />
          <button type="button" className="ig-ikon" onClick={bagi}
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

      {formSuka && (
        <section className="bc-kartu bc-bagian">
          <h2 className="sh-judul">Suka berita ini</h2>
          <p className="sh-catatan">Isi nama dan email. Data ini hanya untuk redaksi dan tidak ditampilkan ke publik.</p>
          <form className="sh-form" onSubmit={kirimSuka} noValidate>
            <label className="sh-label">Nama
              <input type="text" autoComplete="name" placeholder="Nama kamu (minimal 3 huruf)"
                value={formSuka.nama}
                onChange={(e) => { const v = e.target.value; setFormSuka((f) => ({ ...f, nama: v })); }} />
            </label>
            <label className="sh-label">Email
              <input type="email" autoComplete="email" placeholder="nama@email.com"
                value={formSuka.email}
                onChange={(e) => { const v = e.target.value; setFormSuka((f) => ({ ...f, email: v })); }} />
            </label>
            <p className="sh-err">{formSuka.err}</p>
            <div className="sh-tombol">
              <button type="button" className="btn-tutup" onClick={() => setFormSuka(null)}>Batal</button>
              <button type="submit" className="btn btn-utama" disabled={formSuka.busy}>Suka</button>
            </div>
          </form>
        </section>
      )}

      <section className="bc-kartu bc-bagian" id="bagianKomentar">
        <h2 className="sh-judul">Komentar</h2>
        <div className="k-list">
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
      </section>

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
