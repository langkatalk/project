'use client';

// Beranda (sisi browser): chip kategori, daftar kartu, infinite scroll, suka, simpan, bagikan.
// Breaking, iklan, pencarian, dan komentar ada di folder components/.

import { useCallback, useEffect, useRef, useState, Fragment } from 'react';
import { getSupabase } from '../lib/supabase';
import { terbitQuery, ambilFotoPenulis, tanggalIndo, UKURAN } from '../lib/berita';
import BreakingSlider from './components/BreakingSlider';
import AdSlot from './components/AdSlot';
import CariMelayang from './components/CariMelayang';
import Cari from './components/Cari';
import Komentar from './components/Komentar';
import MenuHp from './components/MenuHp';
import './components/beranda-atas.css';

const REGEX_EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

const IKON = {
  hati: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z"/></svg>',
  komen: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 8.6 8.6 0 0 1-3.7-.8L3 21l1.9-5.1A8.4 8.4 0 1 1 21 11.5z"/></svg>',
  kirim: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4 20-7z"/></svg>',
  simpan: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>',
};

const PLATFORM = [
  { kunci: 'instagram', nama: 'Instagram', svg: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/></svg>' },
  { kunci: 'facebook', nama: 'Facebook', svg: '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M13.5 22v-8h2.7l.4-3.2h-3.1V8.8c0-.9.3-1.5 1.6-1.5h1.6V4.4c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.4-4 4.1v2.4H7.6V14h2.7v8z"/></svg>' },
  { kunci: 'youtube', nama: 'YouTube', svg: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="4"/><path d="M10 9.5v5l4.5-2.5z" fill="currentColor" stroke="none"/></svg>' },
  { kunci: 'tiktok', nama: 'TikTok', svg: '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M16.5 3c.3 2.4 1.7 3.9 4 4.1v3.2c-1.4.1-2.7-.3-4-1.1v6.3a5.5 5.5 0 1 1-5.5-5.5c.3 0 .6 0 .9.1v3.3a2.3 2.3 0 1 0 1.4 2.1V3z"/></svg>' },
];

// Hanya link https yang dipakai
function bersihUrl(u) {
  if (typeof u !== 'string') return '';
  const t = u.trim();
  if (!/^https:\/\//i.test(t)) return '';
  return t.replace(/"/g, '%22').replace(/</g, '%3C').replace(/>/g, '%3E');
}

function ambilLokal(kunci) {
  try { return JSON.parse(localStorage.getItem(kunci) || '[]'); } catch (e) { return []; }
}

function simpanLokal(kunci, himpunan) {
  localStorage.setItem(kunci, JSON.stringify(Array.from(himpunan)));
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

async function ambilHalaman(filter, dari) {
  const sb = getSupabase();
  if (!sb) throw new Error('Koneksi belum siap');

  if (filter === '__simpan') {
    const ids = ambilLokal('lk_saved_ids');
    if (!ids.length) return { data: [], selesai: true };
    const r = await terbitQuery(sb).in('id', ids);
    if (r.error) throw r.error;
    return { data: r.data || [], selesai: true };
  }

  let q = terbitQuery(sb).range(dari, dari + UKURAN - 1);
  if (filter) q = q.eq('category', filter);
  const r = await q;
  if (r.error) throw r.error;
  const data = r.data || [];
  return { data, selesai: data.length < UKURAN };
}

function Kartu({ a, foto, suka, simpan, onSuka, onSimpan, onBagi, onKomen }) {
  const tujuan = '/baca/' + encodeURIComponent(a.slug || a.id);
  const nama = a.author_name || 'Redaksi';
  const inisial = nama.charAt(0).toUpperCase();

  return (
    <article className="ig-kartu" data-id={a.id}>
      <header className="ig-kepala">
        {foto
          ? <img className="av av-foto" src={foto} alt={nama} width={34} height={34} loading="lazy" decoding="async" />
          : <span className="av">{inisial}</span>}
        <div className="ig-info">
          <b>{nama}</b>
          <small>{a.category || 'Umum'} • {tanggalIndo(a.published_at)}</small>
        </div>
        {a.is_breaking && <span className="lencana">BREAKING</span>}
        {a.is_exclusive && <span className="lencana">EKSKLUSIF</span>}
      </header>

      <a href={tujuan} className={'ig-media' + (a.cover_url ? '' : ' ig-media-kosong')}>
        {a.cover_url
          ? <img className="ig-gambar" src={a.cover_url} alt={a.title} width={1200} height={600} loading="lazy" decoding="async" />
          : <span>Langkatalk</span>}
        {a.cover_caption && <span className="ig-keterangan">{a.cover_caption}</span>}
      </a>

      <div className="ig-aksi">
        <button type="button" className={'ig-ikon suka' + (suka ? ' aktif' : '')} onClick={onSuka}
          aria-label="Suka" aria-pressed={suka} dangerouslySetInnerHTML={{ __html: IKON.hati }} />
        <button type="button" className="ig-ikon" onClick={onKomen}
          aria-label="Komentar" dangerouslySetInnerHTML={{ __html: IKON.komen }} />
        <button type="button" className="ig-ikon" onClick={onBagi}
          aria-label="Bagikan" dangerouslySetInnerHTML={{ __html: IKON.kirim }} />
        <button type="button" className={'ig-ikon ig-simpan' + (simpan ? ' aktif' : '')} onClick={onSimpan}
          aria-label="Simpan" dangerouslySetInnerHTML={{ __html: IKON.simpan }} />
      </div>

      <div className="ig-isi">
        <p className="ig-jumlah"><span>{a.like_count || 0}</span> suka</p>
        <h2 className="ig-judul"><a href={tujuan}>{a.title}</a></h2>
        {a.description && <p className="ig-desk">{a.description}</p>}
        <button type="button" className="ig-lihat" onClick={onKomen}>
          Lihat {a.comment_count || 0} komentar
        </button>
      </div>
    </article>
  );
}

export default function BerandaClient({ awal, peta: petaAwal, kategori, filterAwal = '', zona = null, ticker = null }) {
  const [filter, setFilter] = useState(filterAwal);
  const [items, setItems] = useState(awal);
  const [peta, setPeta] = useState(petaAwal);
  const [memuat, setMemuat] = useState(false);
  const [status, setStatus] = useState('');
  const [disukai, setDisukai] = useState(() => new Set());
  const [disimpan, setDisimpan] = useState(() => new Set());
  const [toast, setToast] = useState('');
  const [sheet, setSheet] = useState(null); // id berita yang sedang diberi suka
  const [form, setForm] = useState({ nama: '', email: '', err: '', busy: false });
  const [akun, setAkun] = useState(null); // null | 'tamu' | { inisial, foto }
  const [sosmed, setSosmed] = useState(null);
  const [komenId, setKomenId] = useState(null); // id berita yang panel komentarnya terbuka
    const [menuKat, setMenuKat] = useState(false);

  // Nilai yang dibaca di dalam fungsi async (menghindari data lama)
  const filterRef = useRef(filterAwal);
  const dariRef = useRef(awal.length);
  const selesaiRef = useRef(awal.length < UKURAN);
  const memuatRef = useRef(false);
  const genRef = useRef(0);
  const sentinelRef = useRef(null);
  const timerToast = useRef(null);

  function tampilkan(pesan) {
    setToast(pesan);
    clearTimeout(timerToast.current);
    timerToast.current = setTimeout(() => setToast(''), 2500);
  }

  // Memuat daftar berita. reset=true mengosongkan daftar dan mulai dari awal.
  const muatBerita = useCallback(async (reset = false) => {
    if (!reset && (memuatRef.current || selesaiRef.current)) return;

    const g = reset ? ++genRef.current : genRef.current;
    const f = filterRef.current;
    const dari = reset ? 0 : dariRef.current;

    memuatRef.current = true;
    setMemuat(true);
    if (reset) {
      setItems([]);
      selesaiRef.current = false;
      dariRef.current = 0;
      setStatus('');
    }

    try {
      const { data, selesai: habis } = await ambilHalaman(f, dari);
      if (g !== genRef.current) return;

      const tambahan = await ambilFotoPenulis(getSupabase(), data);
      if (g !== genRef.current) return;

      setPeta((p) => ({ ...p, ...tambahan }));
      setItems((prev) => (reset ? data : [...prev, ...data]));
      dariRef.current = dari + data.length;
      selesaiRef.current = habis;

      if (habis && reset && data.length === 0) {
        setStatus(f === '__simpan' ? 'Belum ada berita yang kamu simpan.' : 'Belum ada berita di kategori ini.');
      } else {
        setStatus(habis ? 'Sudah semua berita ditampilkan.' : '');
      }
    } catch (e) {
      console.error('[beranda]', e);
      if (g === genRef.current) setStatus('Gagal memuat berita. Coba lagi sebentar lagi.');
    } finally {
      if (g === genRef.current) {
        memuatRef.current = false;
        setMemuat(false);
      }
    }
  }, []);

  // Muat rekaman suka dan simpan, akun, dan sosial media setelah halaman tampil
  useEffect(() => {
    setDisukai(new Set(ambilLokal('lk_liked_ids')));
    setDisimpan(new Set(ambilLokal('lk_saved_ids')));

    const sb = getSupabase();
    if (!sb) { setAkun('tamu'); return; }

    (async () => {
      try {
        const sesi = await sb.auth.getSession();
        const user = sesi.data && sesi.data.session && sesi.data.session.user;
        if (!user) { setAkun('tamu'); return; }
        const p = await sb.from('profiles').select('username,full_name,avatar_url').eq('id', user.id).maybeSingle();
        const pr = (p && p.data) || {};
        setAkun({
          inisial: ((pr.full_name || pr.username || '?').trim().charAt(0) || '?').toUpperCase(),
          foto: pr.avatar_url || '',
        });
      } catch (e) {
        setAkun('tamu');
      }
    })();

    (async () => {
      try {
        const r = await sb.from('site_settings').select('value').eq('key', 'sosmed').maybeSingle();
        if (r.error || !r.data) return;
        let v = r.data.value;
        if (typeof v === 'string') v = JSON.parse(v);
        if (v && typeof v === 'object') setSosmed(v);
      } catch (e) {
        // Diam saja: ikon sosial tidak tampil
      }
    })();
  }, []);

  // Infinite scroll
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !('IntersectionObserver' in window)) return;
    const pengamat = new IntersectionObserver((entri) => {
      if (entri[0].isIntersecting) muatBerita(false);
    }, { rootMargin: '400px 0px' });
    pengamat.observe(el);
    return () => pengamat.disconnect();
  }, [muatBerita]);

  function pilihKategori(nilai) {
    filterRef.current = nilai;
    setFilter(nilai);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    muatBerita(true);
  }

  // Suka
  function terapkanSuka(id, data) {
    const d = Array.isArray(data) ? data[0] : data;
    if (!d) return false;
    const n = new Set(disukai);
    if (d.disukai) n.add(id); else n.delete(id);
    setDisukai(n);
    simpanLokal('lk_liked_ids', n);
    setItems((prev) => prev.map((a) => (a.id === id ? { ...a, like_count: d.jumlah ?? a.like_count } : a)));
    return !!d.disukai;
  }

  async function tanganiSuka(id) {
    const sb = getSupabase();
    if (!sb) return tampilkan('Koneksi belum siap');

    if (disukai.has(id)) {
      const r = await sb.rpc('suka_berita', {
        p_article_id: id, p_device_id: idPerangkat(), p_nama: null, p_email: null,
      });
      if (r.error) {
        if (/Nama|Email/i.test(r.error.message)) return bukaFormSuka(id);
        return tampilkan('Gagal: ' + r.error.message);
      }
      terapkanSuka(id, r.data);
      tampilkan('Suka dibatalkan');
      return;
    }
    bukaFormSuka(id);
  }

  function bukaFormSuka(id) {
    setForm({ nama: '', email: '', err: '', busy: false });
    setSheet(id);
  }

  async function kirimSuka(e) {
    e.preventDefault();
    const nama = form.nama.trim();
    const email = form.email.trim().toLowerCase();
    if (nama.length < 3) return setForm((f) => ({ ...f, err: 'Nama minimal 3 huruf.' }));
    if (!REGEX_EMAIL.test(email)) return setForm((f) => ({ ...f, err: 'Email belum benar.' }));

    const sb = getSupabase();
    if (!sb) return;
    const id = sheet;

    setForm((f) => ({ ...f, busy: true, err: '' }));
    const r = await sb.rpc('suka_berita', {
      p_article_id: id, p_device_id: idPerangkat(), p_nama: nama, p_email: email,
    });
    setForm((f) => ({ ...f, busy: false }));

    if (r.error) return setForm((f) => ({ ...f, err: r.error.message }));

    const sekarang = terapkanSuka(id, r.data);
    setSheet(null);
    tampilkan(sekarang ? 'Berita disukai' : 'Suka dibatalkan');
  }

  // Simpan
  function toggleSimpan(id) {
    const n = new Set(disimpan);
    const on = !n.has(id);
    if (on) n.add(id); else n.delete(id);
    setDisimpan(n);
    simpanLokal('lk_saved_ids', n);
    tampilkan(on ? 'Berita disimpan' : 'Dihapus dari daftar simpan');
    if (!on && filterRef.current === '__simpan') {
      setItems((prev) => prev.filter((a) => a.id !== id));
    }
  }

  // Bagikan
  function bagi(a) {
    const url = window.location.origin + '/baca/' + encodeURIComponent(a.slug || a.id);
    if (navigator.share) {
      navigator.share({ title: 'Langkatalk', url }).catch(() => {});
      return;
    }
    if (navigator.clipboard) {
      navigator.clipboard.writeText(url).then(() => tampilkan('Tautan disalin'));
    } else {
      tampilkan(url);
    }
  }

  return (
    <>
                  <header className="lk-header">
        <span className="lk-kiri">
          <MenuHp bagian="beranda" onPilih={pilihKategori} />
              <span className="cari-hp"><Cari /></span>
          <button type="button" className="kat-hp-btn" onClick={() => setMenuKat(true)}>Kategori</button>
        </span>
        <nav className="lk-chips" aria-label="Kategori berita">
          {[{ nama: 'Semua', nilai: '' }]
            .concat(kategori.map((n) => ({ nama: n.split(' dan ')[0], nilai: n })))
            .concat([{ nama: 'Disimpan', nilai: '__simpan' }])
            .map((p) => (
              <button
                key={p.nilai}
                type="button"
                className={'chip-kat' + (p.nilai === filter ? ' on' : '')}
                onClick={() => pilihKategori(p.nilai)}
              >
                {p.nama}
                  </button>
            ))}
        </nav>
      </header>
      <div className="lk-logo-besar">
        <a href="/">
          <img src="/logo-landscape.png" alt="Langkatalk, Menghubungkan Cerita Langkat" width={1200} height={400} />
        </a>
      </div>
      {ticker}

      {menuKat && (
        <div className="bi-latar" role="dialog" aria-modal="true" aria-label="Semua kategori"
          onClick={(e) => { if (e.target === e.currentTarget) setMenuKat(false); }}>
          <div className="bi-kaca">
            <div className="bi-atas">
              <h2>Kategori</h2>
              <button type="button" className="bi-tutup" onClick={() => setMenuKat(false)} aria-label="Tutup">✕</button>
            </div>
            <div className="kat-pop-isi">
              {[{ nama: 'Semua', nilai: '' }]
                .concat(kategori.map((n) => ({ nama: n.split(' dan ')[0], nilai: n })))
                .concat([{ nama: 'Disimpan', nilai: '__simpan' }])
                .map((p) => (
                  <button
                    key={p.nilai}
                    type="button"
                    className={'chip-kat' + (p.nilai === filter ? ' on' : '')}
                    onClick={() => { setMenuKat(false); pilihKategori(p.nilai); }}
                  >
                    {p.nama}
                  </button>
                ))}
            </div>
          </div>
        </div>
      )}
        
      <BreakingSlider />
      <div hidden={filter !== ''}>{zona}</div>
      <AdSlot slot="banner_atas" />
      <AdSlot slot="google_atas" />

      <main className="lk-feed">
        {items.map((a, i) => (
          <Fragment key={a.id}>
            <Kartu
              a={a}
              foto={peta[a.author_id]}
              suka={disukai.has(a.id)}
              simpan={disimpan.has(a.id)}
              onSuka={() => tanganiSuka(a.id)}
              onSimpan={() => toggleSimpan(a.id)}
              onBagi={() => bagi(a)}
              onKomen={() => setKomenId(a.id)}
            />
            {filter !== '__simpan' && i === 3 && <AdSlot slot="feed_1" />}
            {filter !== '__simpan' && i === 7 && <AdSlot slot="feed_google" />}
            {filter !== '__simpan' && i === 11 && <AdSlot slot="feed_2" />}
          </Fragment>
        ))}
      </main>

      <div ref={sentinelRef} className="lk-sentinel" aria-hidden="true" />
      <p className="lk-status" role="status">{memuat ? 'Memuat…' : status}</p>
      <AdSlot slot="banner_bawah" />

      <footer className="lk-footer">
        <nav className="lk-sosmed" aria-label="Media sosial Langkatalk" hidden={!sosmed}>
          {PLATFORM.map((p) => {
            const url = bersihUrl(sosmed ? sosmed[p.kunci] : '');
            if (!url) return null;
            return (
              <a
                key={p.kunci}
                className="lk-sosmed-ikon"
                href={url}
                target="_blank"
                rel="noopener nofollow"
                aria-label={p.nama}
                title={p.nama}
                dangerouslySetInnerHTML={{ __html: p.svg }}
              />
            );
          })}
        </nav>
        <div><b>Langkatalk</b> • Dari hulu ke hilir, dari bukit ke layar.</div>
        <div className="lk-footer-link">
          <a href="/">Beranda</a>
          <a href="/tulis">Tulis</a>
          <a href="/redaksi">Redaksi</a>
          <a href="/privasi">Privasi</a>
          <a href="/pedoman">Pedoman</a>
          <a href="/tentang">Tentang Kami</a>
          <a href="/masthead">Susunan Redaksi</a>
        </div>
      </footer>

      {/* Panel suka */}
      <div className={'lk-sheet-bg' + (sheet ? ' on' : '')} onClick={() => setSheet(null)} />
      <div className={'lk-sheet' + (sheet ? ' on' : '')} role="dialog" aria-modal="true">
        <div className="lk-grip" />
        <h3 className="sh-judul">Suka berita ini</h3>
        <p className="sh-catatan">Isi nama dan email dulu. Data ini hanya untuk redaksi dan tidak ditampilkan ke publik.</p>
        <form className="sh-form" onSubmit={kirimSuka} noValidate>
          <label className="sh-label">
            Nama
            <input
              type="text"
              autoComplete="name"
              placeholder="Nama kamu (minimal 3 huruf)"
              value={form.nama}
              onChange={(e) => { const v = e.target.value; setForm((f) => ({ ...f, nama: v })); }}
            />
          </label>
          <label className="sh-label">
            Email
            <input
              type="email"
              autoComplete="email"
              placeholder="nama@email.com"
              value={form.email}
              onChange={(e) => { const v = e.target.value; setForm((f) => ({ ...f, email: v })); }}
            />
          </label>
          <p className="sh-err">{form.err}</p>
          <div className="sh-tombol">
            <button type="button" className="btn-tutup" onClick={() => setSheet(null)}>Batal</button>
            <button type="submit" className="btn btn-utama" disabled={form.busy}>Suka</button>
          </div>
        </form>
      </div>

      {/* Panel komentar */}
      <CariMelayang />
<Komentar
        id={komenId}
        onTutup={() => setKomenId(null)}
        onToast={tampilkan}
      />

      <div className={'lk-toast' + (toast ? ' on' : '')} role="status">{toast}</div>
    </>
  );
}
