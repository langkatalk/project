'use client';

// Menu Breaking News, Iklan, dan Halaman Legal di Ruang Redaksi.

import { useEffect, useMemo, useState } from 'react';
import { getSupabase } from '../../lib/supabase';

const SLOT_IKLAN = [
  { id: 'banner_atas', nama: 'Banner atas', tipe: 'manual', w: 1200, h: 300, catatan: 'Di bawah breaking news, lebar penuh (4:1)' },
  { id: 'feed_1', nama: 'Sisipan feed 1', tipe: 'manual', w: 1200, h: 600, catatan: 'Setelah kartu ke-4 (2:1)' },
  { id: 'feed_2', nama: 'Sisipan feed 2', tipe: 'manual', w: 1200, h: 600, catatan: 'Setelah kartu ke-12 (2:1)' },
  { id: 'banner_bawah', nama: 'Banner bawah', tipe: 'manual', w: 1200, h: 300, catatan: 'Di atas footer (4:1)' },
  { id: 'google_atas', nama: 'Google Ads atas', tipe: 'adsense', catatan: 'Di bawah breaking news. Tersembunyi jika tidak aktif' },
  { id: 'feed_google', nama: 'Google Ads feed', tipe: 'adsense', catatan: 'Setelah kartu ke-8. Tersembunyi jika tidak aktif' },
];

const HALAMAN_LEGAL = [
  { kunci: 'privasi', judul: 'Kebijakan Privasi', alamat: '/privasi', pemred: false },
  { kunci: 'pedoman', judul: 'Pedoman Pemberitaan', alamat: '/pedoman', pemred: false },
  { kunci: 'tentang', judul: 'Tentang Kami', alamat: '/tentang', pemred: true },
  { kunci: 'masthead', judul: 'Susunan Redaksi', alamat: '/masthead', pemred: true },
];

function tgl(d) {
  return d ? new Date(d).toLocaleDateString('id-ID', {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta',
  }) : '';
}

function muatGambar(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('File gambar tidak bisa dibaca.'));
    img.src = url;
  });
}

function keBlob(canvas, tipe, kualitas) {
  return new Promise((resolve) => canvas.toBlob(resolve, tipe, kualitas));
}

// Potong gambar sesuai rasio ruang iklan, lalu kompres WebP (cadangan JPG)
async function potongIklan(file, w, h) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error('Pilih gambar JPG, PNG, atau WebP.');
  if (file.size > 2 * 1024 * 1024) throw new Error('Ukuran foto maksimal 2 MB sebelum dikompres.');

  const url = URL.createObjectURL(file);
  try {
    const img = await muatGambar(url);
    const sw = img.naturalWidth;
    const sh = img.naturalHeight;
    const rasio = w / h;
    let cw = sw, ch = sh, sx = 0, sy = 0;
    if (sw / sh > rasio) { cw = sh * rasio; sx = (sw - cw) / 2; } else { ch = sw / rasio; sy = (sh - ch) / 2; }

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    canvas.getContext('2d').drawImage(img, sx, sy, cw, ch, 0, 0, w, h);

    let blob = await keBlob(canvas, 'image/webp', 0.82);
    let ext = 'webp';
    if (!blob || blob.type !== 'image/webp') { blob = await keBlob(canvas, 'image/jpeg', 0.82); ext = 'jpg'; }
    if (!blob) throw new Error('Gagal memproses gambar.');
    return { blob, ext };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/* ---------- Breaking News ---------- */

export function BreakingRedaksi({ kabarkan }) {
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');

  async function muat() {
    const sb = getSupabase();
    if (!sb) return setErr('Koneksi ke database belum siap.');
    const r = await sb.from('articles')
      .select('id,title,category,breaking_urutan,published_at')
      .eq('status', 'terbit')
      .is('deleted_at', null)
      .order('published_at', { ascending: false })
      .limit(100);
    if (r.error) return setErr('Gagal memuat naskah terbit: ' + r.error.message);
    setErr('');
    setData(r.data || []);
  }

  useEffect(() => { muat(); }, []);

  async function ubah(a, nilai, elemen) {
    const sb = getSupabase();
    const urutan = nilai ? Number(nilai) : null;
    const r = await sb.rpc('set_breaking', { p_id: Number(a.id), p_urutan: urutan });
    if (r.error) {
      kabarkan('Gagal: ' + r.error.message);
      elemen.value = a.breaking_urutan || '';
      return;
    }
    kabarkan(urutan ? 'Breaking news urutan ' + urutan + ' diperbarui' : 'Berita dilepas dari breaking news');
    muat();
  }

  if (err) return <section className="rd-kotak"><p className="rd-err">{err}</p></section>;
  if (!data) return <section className="rd-kotak"><p className="rd-kotak-kosong">Memuat breaking news…</p></section>;

  const aktif = data.filter((a) => a.breaking_urutan);

  return (
    <>
      <section className="rd-kotak">
        <h2>Breaking News</h2>
        <p className="rd-catatan">Pilih hingga tiga berita. Urutan 1 tampil paling besar di beranda, urutan 2 dan 3 tampil sebagai geser. Berita breaking tetap tampil di feed.</p>
        <div className="rd-bk-slots">
          {[1, 2, 3].map((n) => {
            const a = aktif.find((x) => x.breaking_urutan === n);
            return (
              <div key={n} className="rd-bk-slot">
                <span className="rd-bk-nomor">{n}</span>
                {a ? <span className="rd-bk-judul">{a.title}</span> : <span className="rd-bk-kosong">Belum dipilih</span>}
              </div>
            );
          })}
        </div>
      </section>

      <section className="rd-kotak">
        <h2>Naskah terbit</h2>
        {data.length === 0 && <p className="rd-kotak-kosong">Belum ada naskah terbit.</p>}
        {data.map((a) => (
          <article key={a.id} className="rd-baris">
            <p className="rd-baris-judul">{a.title || '(Tanpa judul)'}</p>
            <p className="rd-baris-meta">{a.category || 'Umum'} • {tgl(a.published_at)}</p>
            <div className="rd-baris-aksi">
              <select className="rd-pilih" aria-label="Urutan breaking news" defaultValue={a.breaking_urutan || ''}
                onChange={(e) => ubah(a, e.target.value, e.target)}>
                <option value="">Lepas</option>
                <option value="1">Urutan 1</option>
                <option value="2">Urutan 2</option>
                <option value="3">Urutan 3</option>
              </select>
            </div>
          </article>
        ))}
      </section>
    </>
  );
}

/* ---------- Iklan ---------- */

function KartuIklan({ s, b, direktur, profil, kabarkan, muat }) {
  const [judul, setJudul] = useState((b && b.title) || '');
  const [link, setLink] = useState((b && b.link_url) || '');
  const [pub, setPub] = useState((b && b.adsense_client) || '');
  const [sid, setSid] = useState((b && b.adsense_slot_id) || '');
  const [aktif, setAktif] = useState(!!(b && b.is_active));
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);

  const pratinjau = useMemo(() => (file ? URL.createObjectURL(file) : (b && b.image_url) || ''), [file, b]);
  const kelasRasio = s.tipe === 'manual' && s.w / s.h === 4 ? 'ik-4-1' : 'ik-2-1';

  async function simpan() {
    const sb = getSupabase();
    const data = { slot: s.id, ad_type: s.tipe, is_active: aktif };

    try {
      if (s.tipe === 'manual') {
        if (link.trim() && !/^https:\/\//i.test(link.trim())) throw new Error('Tautan tujuan harus mulai dengan https://');
        let imageUrl = b ? b.image_url : null;
        if (file) {
          const hasil = await potongIklan(file, s.w, s.h);
          const path = 'ads/' + profil.id + '/' + Date.now() + '.' + hasil.ext;
          const up = await sb.storage.from('articles').upload(path, hasil.blob, {
            contentType: hasil.blob.type, cacheControl: '31536000', upsert: false,
          });
          if (up.error) throw new Error('Unggah gambar gagal: ' + up.error.message);
          imageUrl = sb.storage.from('articles').getPublicUrl(path).data.publicUrl;
        }
        if (aktif && !imageUrl) throw new Error('Pasang foto iklan dulu sebelum diaktifkan.');
        Object.assign(data, { title: judul.trim() || null, link_url: link.trim() || null, image_url: imageUrl });
      } else {
        const pubBersih = pub.trim();
        const sidBersih = sid.trim();
        if (aktif && !(/^ca-pub-\d+$/.test(pubBersih) && /^\d+$/.test(sidBersih))) {
          throw new Error('Isi ID Publisher (ca-pub-...) dan ID slot dengan benar sebelum diaktifkan.');
        }
        Object.assign(data, { adsense_client: pubBersih || null, adsense_slot_id: sidBersih || null });
      }
    } catch (e) {
      return kabarkan(e.message || 'Periksa isian iklan');
    }

    setBusy(true);
    const r = b
      ? await sb.from('ads').update(data).eq('id', b.id)
      : await sb.from('ads').insert(data);
    setBusy(false);

    if (r.error) return kabarkan('Gagal menyimpan: ' + r.error.message);
    setFile(null);
    kabarkan(aktif ? 'Iklan disimpan dan aktif' : 'Iklan disimpan (nonaktif)');
    muat();
  }

  return (
    <article className="rd-baris ik-kartu">
      <div className="ik-atas">
        <div>
          <p className="rd-baris-judul">{s.nama}</p>
          <p className="rd-baris-meta">{s.catatan}</p>
        </div>
        <span className={'rd-status ' + (aktif ? 'terbit' : 'arsip')}>{aktif ? 'Aktif' : 'Nonaktif'}</span>
      </div>

      {s.tipe === 'manual' && (
        <div className={'ik-pratinjau ' + kelasRasio}>
          {pratinjau
            ? <img className="ik-gambar" src={pratinjau} alt={judul || s.nama} />
            : <div className="ik-kosong">Belum ada foto</div>}
        </div>
      )}

      {direktur && s.tipe === 'manual' && (
        <div className="ik-form">
          <label className="rd-label">Judul iklan
            <input type="text" value={judul} onChange={(e) => setJudul(e.target.value)} /></label>
          <label className="rd-label">Tautan tujuan (mulai dengan https://)
            <input type="url" placeholder="https://..." value={link} onChange={(e) => setLink(e.target.value)} /></label>
          <label className="rd-label">Foto iklan (akan dipotong {s.w} × {s.h} px)
            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setFile(e.target.files[0] || null)} /></label>
        </div>
      )}

      {direktur && s.tipe === 'adsense' && (
        <div className="ik-form">
          <label className="rd-label">ID Publisher AdSense (ca-pub-...)
            <input type="text" placeholder="ca-pub-1234567890123456" value={pub} onChange={(e) => setPub(e.target.value)} /></label>
          <label className="rd-label">ID slot iklan (angka)
            <input type="text" placeholder="1234567890" value={sid} onChange={(e) => setSid(e.target.value)} /></label>
        </div>
      )}

      {direktur && (
        <div className="ik-aksi">
          <label className="rd-cek">
            <input type="checkbox" checked={aktif} onChange={(e) => setAktif(e.target.checked)} /> Aktifkan
          </label>
          <button type="button" className="btn-xs utama" disabled={busy} onClick={simpan}>Simpan</button>
        </div>
      )}
    </article>
  );
}

export function IklanRedaksi({ profil, kabarkan }) {
  const [iklan, setIklan] = useState(null);
  const [err, setErr] = useState('');
  const direktur = profil.role === 'direktur';

  async function muat() {
    const sb = getSupabase();
    if (!sb) return setErr('Koneksi ke database belum siap.');
    const r = await sb.from('ads').select('*').order('created_at', { ascending: true });
    if (r.error) return setErr('Gagal memuat iklan: ' + r.error.message);
    setErr('');
    setIklan(r.data || []);
  }

  useEffect(() => { muat(); }, []);

  if (err) return <section className="rd-kotak"><p className="rd-err">{err}</p></section>;
  if (!iklan) return <section className="rd-kotak"><p className="rd-kotak-kosong">Memuat iklan…</p></section>;

  return (
    <section className="rd-kotak">
      <h2>Iklan</h2>
      <p className="rd-catatan">
        {direktur
          ? 'Foto iklan otomatis dipotong dan dikompres sesuai ukuran ruang. Ruang yang tidak aktif tidak menyisakan tempat di beranda.'
          : 'Kamu hanya bisa melihat iklan. Pengelolaan iklan dilakukan oleh direktur.'}
      </p>
      {SLOT_IKLAN.map((s) => (
        <KartuIklan
          key={s.id + (iklan.find((x) => x.slot === s.id) ? iklan.find((x) => x.slot === s.id).updated_at || '' : '')}
          s={s}
          b={iklan.find((x) => x.slot === s.id) || null}
          direktur={direktur}
          profil={profil}
          kabarkan={kabarkan}
          muat={muat}
        />
      ))}
    </section>
  );
}

/* ---------- Halaman Legal ---------- */

function KartuLegal({ h, awal, kabarkan, muat, bisaEdit }) {
  const [teks, setTeks] = useState(awal);
  const [busy, setBusy] = useState(false);

  async function simpan() {
    const sb = getSupabase();
    const bersih = teks.trim();
    if (bersih.length < 50) return kabarkan('Isi halaman terlalu pendek');

    const key = 'halaman_' + h.kunci;
    setBusy(true);
    const cek = await sb.from('site_settings').select('key').eq('key', key).maybeSingle();
    const r = cek.data
      ? await sb.from('site_settings').update({ value: bersih, updated_at: new Date().toISOString() }).eq('key', key)
      : await sb.from('site_settings').insert({ key, value: bersih });
    setBusy(false);

    if (r.error) return kabarkan('Gagal menyimpan: ' + r.error.message);
    kabarkan('Disimpan. Halaman publik sudah diperbarui.');
    muat();
  }

  async function kembalikan() {
    if (!confirm('Hapus teks yang tersimpan? Halaman publik akan kembali ke teks awal.')) return;
    const sb = getSupabase();
    setBusy(true);
    const r = await sb.from('site_settings').delete().eq('key', 'halaman_' + h.kunci);
    setBusy(false);
    if (r.error) return kabarkan('Gagal: ' + r.error.message);
    setTeks('');
    kabarkan('Dikembalikan ke teks awal');
    muat();
  }

  return (
    <article className="rd-baris hl-kartu">
      <div className="hl-atas">
        <p className="rd-baris-judul">{h.judul}</p>
        <a className="btn-xs" href={h.alamat} target="_blank" rel="noopener">Lihat halaman</a>
      </div>
      <label className="rd-label">Isi halaman
        <textarea className="hl-textarea" value={teks} disabled={!bisaEdit} onChange={(e) => setTeks(e.target.value)} />
      </label>
      {bisaEdit && (
        <div className="rd-baris-aksi">
          <button type="button" className="btn-xs utama" disabled={busy} onClick={simpan}>Simpan</button>
          <button type="button" className="btn-xs" disabled={busy} onClick={kembalikan}>Kembalikan ke teks awal</button>
        </div>
      )}
    </article>
  );
}

export function HalamanLegalRedaksi({ profil, kabarkan }) {
  const [isi, setIsi] = useState(null);
  const [err, setErr] = useState('');

  function bisaEdit(h) {
    return profil.role === 'direktur' || (profil.role === 'pemred' && h.pemred);
  }

  async function muat() {
    const sb = getSupabase();
    if (!sb) return setErr('Koneksi ke database belum siap.');
    const r = await sb.from('site_settings')
      .select('key,value')
      .in('key', HALAMAN_LEGAL.map((h) => 'halaman_' + h.kunci));
    if (r.error) return setErr('Gagal memuat halaman: ' + r.error.message);
    const peta = {};
    (r.data || []).forEach((x) => { peta[x.key] = x.value; });
    setErr('');
    setIsi(peta);
  }

  useEffect(() => { muat(); }, []);

  const daftar = HALAMAN_LEGAL.filter(bisaEdit);

  if (err) return <section className="rd-kotak"><p className="rd-err">{err}</p></section>;
  if (!isi) return <section className="rd-kotak"><p className="rd-kotak-kosong">Memuat halaman…</p></section>;
  if (!daftar.length) return <section className="rd-kotak"><p className="rd-kotak-kosong">Kamu tidak punya akses ke halaman legal.</p></section>;

  return (
    <section className="rd-kotak">
      <h2>Halaman Legal</h2>
      <p className="rd-catatan">Teks di sini tampil di halaman publik setelah disimpan. Baris berawalan “## ” menjadi judul, “- ” menjadi daftar, dan baris kosong memisahkan paragraf.</p>
      {daftar.map((h) => (
        <KartuLegal
          key={h.kunci + (isi['halaman_' + h.kunci] || '')}
          h={h}
          awal={isi['halaman_' + h.kunci] || ''}
          kabarkan={kabarkan}
          muat={muat}
          bisaEdit={bisaEdit(h)}
        />
      ))}
    </section>
  );
}
