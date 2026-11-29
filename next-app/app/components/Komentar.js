'use client';

// Panel komentar. Komentar baru tampil setelah disetujui redaksi. Jeda 30 detik per berita.

import { useEffect, useState } from 'react';
import { getSupabase } from '../../lib/supabase';

const REGEX_EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const JEDA_MS = 30000;

function tanggal(d) {
  return d ? new Date(d).toLocaleDateString('id-ID', {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta',
  }) : '';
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

export default function Komentar({ id, onTutup, onToast }) {
  const [daftar, setDaftar] = useState(null); // null = memuat
  const [form, setForm] = useState({ nama: '', email: '', isi: '', err: '', busy: false });

  useEffect(() => {
    if (!id) return;
    let batal = false;
    setDaftar(null);
    setForm({ nama: '', email: '', isi: '', err: '', busy: false });
    (async () => {
      const sb = getSupabase();
      if (!sb) return setDaftar([]);
      const r = await sb.from('public_comments')
        .select('guest_name,body,created_at')
        .eq('article_id', id)
        .order('created_at', { ascending: false })
        .limit(30);
      if (batal) return;
      setDaftar(r.error ? 'gagal' : (r.data || []));
    })();
    return () => { batal = true; };
  }, [id]);

  async function kirim(e) {
    e.preventDefault();
    const nama = form.nama.trim();
    const email = form.email.trim().toLowerCase();
    const isi = form.isi.trim();

    let salah = '';
    if (nama.length < 3) salah = 'Nama minimal 3 huruf.';
    else if (!REGEX_EMAIL.test(email)) salah = 'Email belum benar.';
    else if (isi.length < 3) salah = 'Komentar minimal 3 karakter.';
    if (salah) return setForm((f) => ({ ...f, err: salah }));

    const kunciJeda = 'lk_cmt_rate_' + id;
    const sisa = JEDA_MS - (Date.now() - Number(localStorage.getItem(kunciJeda) || 0));
    if (sisa > 0) {
      return setForm((f) => ({ ...f, err: 'Tunggu ' + Math.ceil(sisa / 1000) + ' detik sebelum mengirim lagi.' }));
    }

    const sb = getSupabase();
    if (!sb) return;
    setForm((f) => ({ ...f, busy: true, err: '' }));
    const r = await sb.from('comments').insert({
      article_id: id,
      guest_name: nama,
      guest_email: email,
      body: isi,
      device_id: idPerangkat(),
      status: 'menunggu',
    });
    setForm((f) => ({ ...f, busy: false }));

    if (r.error) return setForm((f) => ({ ...f, err: 'Komentar belum terkirim: ' + r.error.message }));

    localStorage.setItem(kunciJeda, String(Date.now()));
    setForm({ nama: '', email: '', isi: '', err: '', busy: false });
    onToast('Komentar terkirim, menunggu persetujuan redaksi');
  }

  return (
    <>
      <div className={'lk-sheet-bg' + (id ? ' on' : '')} onClick={onTutup} />
      <div className={'lk-sheet' + (id ? ' on' : '')} role="dialog" aria-modal="true">
        <div className="lk-grip" />
        <h3 className="sh-judul">Komentar</h3>

        <div className="k-list">
          {daftar === null && <p className="sh-catatan">Memuat komentar…</p>}
          {daftar === 'gagal' && <p className="sh-catatan">Komentar belum bisa dimuat.</p>}
          {Array.isArray(daftar) && daftar.length === 0 && (
            <p className="sh-catatan">Belum ada komentar. Jadilah yang pertama.</p>
          )}
          {Array.isArray(daftar) && daftar.map((c, i) => (
            <div key={i} className="k-item">
              <b>{c.guest_name}</b>
              <small>{tanggal(c.created_at)}</small>
              <p>{c.body}</p>
            </div>
          ))}
        </div>

        <form className="sh-form" onSubmit={kirim} noValidate>
          <label className="sh-label">
            Nama
            <input type="text" autoComplete="name" placeholder="Nama kamu (minimal 3 huruf)"
              value={form.nama} onChange={(e) => { const v = e.target.value; setForm((f) => ({ ...f, nama: v })); }} />
          </label>
          <label className="sh-label">
            Email
            <input type="email" autoComplete="email" placeholder="nama@email.com"
              value={form.email} onChange={(e) => { const v = e.target.value; setForm((f) => ({ ...f, email: v })); }} />
          </label>
          <label className="sh-label">
            Komentar
            <textarea rows={3} maxLength={500} placeholder="Tulis komentar (3–500 karakter)"
              value={form.isi} onChange={(e) => { const v = e.target.value; setForm((f) => ({ ...f, isi: v })); }} />
          </label>
          <p className="sh-catatan">Email tidak ditampilkan ke publik. Komentar tampil setelah disetujui redaksi.</p>
          <p className="sh-err">{form.err}</p>
          <div className="sh-tombol">
            <button type="button" className="btn-tutup" onClick={onTutup}>Tutup</button>
            <button type="submit" className="btn btn-utama" disabled={form.busy}>Kirim komentar</button>
          </div>
        </form>
      </div>
    </>
  );
}
