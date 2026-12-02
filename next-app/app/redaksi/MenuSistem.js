'use client';

// Menu Pengaturan Situs, Kategori, Zona PIN, Notifikasi, dan Profil Saya di Ruang Redaksi.

import { useEffect, useState } from 'react';
import { getSupabase } from '../../lib/supabase';
import BerkasKaryawan from './BerkasKaryawan';

const REGEX_EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const KUNCI_SITUS = ['nama_situs', 'tagline', 'badan_hukum', 'alamat', 'telepon', 'email', 'instagram'];
const LABEL_SITUS = {
  nama_situs: 'Nama situs', tagline: 'Tagline', badan_hukum: 'Badan hukum', alamat: 'Alamat',
  telepon: 'Telepon', email: 'Email redaksi', instagram: 'Tautan Instagram (mulai dengan https://)',
};
const BAWAAN_PIN = { cuaca: 1, pembangunan: 1, laporan: 1 };
const UKURAN_PIN = [['besar', 'Besar'], ['sedang', 'Sedang'], ['kecil', 'Kecil']];
const MASA_PIN = [['tetap', 'Tetap seperti sekarang'], ['selamanya', 'Selamanya'], ['24jam', '24 jam dari sekarang'], ['7hari', '7 hari dari sekarang']];
const STATUS_PER_PERAN = {
  direktur: ['diajukan', 'disunting', 'ditinjau'],
  pemred: ['diajukan', 'disunting', 'ditinjau'],
  redaktur: ['disunting'],
  editor: ['diajukan'],
};
const LABEL_NASKAH = { diajukan: 'Diajukan', disunting: 'Disunting', ditinjau: 'Ditinjau' };

function tgl(d) {
  return d ? new Date(d).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta' }) : '';
}

function tglJam(d) {
  return d ? new Date(d).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' }) : '';
}

function tujuanValid(t) {
  return !t || /^https:\/\//i.test(t) || /^\/[a-z0-9\-\/]*(\?.*)?$/i.test(t) || /^[a-z0-9\-]+\.html(\?.*)?$/i.test(t);
}

function berakhirDari(masa, sebelumnya) {
  const hari = masa === '24jam' ? 1 : (masa === '7hari' ? 7 : 0);
  if (hari) return new Date(Date.now() + hari * 86400000).toISOString();
  if (masa === 'selamanya') return null;
  return sebelumnya || null;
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

// Potong persegi (untuk foto profil) atau 2:1 (untuk gambar PIN), lalu kompres
async function potong(file, w, h) {
  const url = URL.createObjectURL(file);
  try {
    const img = await muatGambar(url);
    const sw = img.naturalWidth, sh = img.naturalHeight;
    const rasio = w / h;
    let cw = sw, ch = sh, sx = 0, sy = 0;
    if (sw / sh > rasio) { cw = sh * rasio; sx = (sw - cw) / 2; } else { ch = sw / rasio; sy = (sh - ch) / 2; }
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    canvas.getContext('2d').drawImage(img, sx, sy, cw, ch, 0, 0, w, h);
    let blob = await keBlob(canvas, 'image/jpeg', 0.85);
    let ext = 'jpg';
    if (!blob) throw new Error('Gagal memproses gambar.');
    return { blob, ext };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/* ---------- Pengaturan Situs ---------- */

export function PengaturanSitus({ kabarkan }) {
  const [nilai, setNilai] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      const sb = getSupabase();
      const r = await sb.from('site_settings').select('key,value').in('key', KUNCI_SITUS);
      if (r.error) return setErr('Gagal memuat: ' + r.error.message);
      const n = {};
      KUNCI_SITUS.forEach((k) => { n[k] = ''; });
      (r.data || []).forEach((x) => { n[x.key] = x.value || ''; });
      setNilai(n);
    })();
  }, []);

  async function simpan(e) {
    e.preventDefault();
    const email = (nilai.email || '').trim();
    const ig = (nilai.instagram || '').trim();
    const telp = (nilai.telepon || '').trim();
    if (email && !REGEX_EMAIL.test(email)) return kabarkan('Format email belum benar.');
    if (ig && !/^https:\/\//i.test(ig)) return kabarkan('Tautan Instagram harus mulai dengan https://');
    if (telp && !/^[0-9+()\-\s]{6,30}$/.test(telp)) return kabarkan('Nomor telepon hanya boleh berisi angka, +, -, spasi, atau tanda kurung.');

    const baris = KUNCI_SITUS.map((k) => ({ key: k, value: (nilai[k] || '').trim(), updated_at: new Date().toISOString() }));
    setBusy(true);
    const r = await getSupabase().from('site_settings').upsert(baris, { onConflict: 'key' });
    setBusy(false);
    if (r.error) return kabarkan('Gagal menyimpan: ' + r.error.message);
    kabarkan('Pengaturan tersimpan. Footer situs akan mengikuti isian ini.');
  }

  if (err) return <section className="rd-kotak"><p className="rd-err">{err}</p></section>;
  if (!nilai) return <section className="rd-kotak"><p className="rd-kotak-kosong">Memuat pengaturan…</p></section>;

  return (
    <section className="rd-kotak">
      <h2>Pengaturan Situs</h2>
      <form onSubmit={simpan} noValidate>
        {KUNCI_SITUS.map((k) => (
          <label key={k} className="rd-label">{LABEL_SITUS[k]}
            <input type="text" value={nilai[k]} onChange={(e) => { const v = e.target.value; setNilai((n) => ({ ...n, [k]: v })); }} />
          </label>
        ))}
        <div className="rd-baris-aksi">
          <button type="submit" className="btn-xs utama" disabled={busy}>Simpan pengaturan</button>
        </div>
      </form>
    </section>
  );
}

/* ---------- Kategori ---------- */

export function KategoriRedaksi({ kabarkan }) {
  const [daftar, setDaftar] = useState(null);
  const [baru, setBaru] = useState('');
  const [buka, setBuka] = useState(null);
  const [tujuan, setTujuan] = useState('');
  const [err, setErr] = useState('');

  async function muat() {
    const sb = getSupabase();
    const c = await sb.from('categories').select('name,sort').order('sort', { ascending: true });
    if (c.error) return setErr('Gagal memuat kategori: ' + c.error.message);
    const j = await sb.rpc('kategori_jumlah_artikel');
    const jumlah = {};
    (j.data || []).forEach((x) => { jumlah[x.nama] = Number(x.jumlah); });
    setErr('');
    setDaftar((c.data || []).map((x) => ({ nama: x.name, urut: x.sort, jumlah: jumlah[x.name] || 0 })));
  }

  useEffect(() => { muat(); }, []);

  async function susun(urutanBaru) {
    const r = await getSupabase().rpc('kategori_susun', { p_urutan: urutanBaru });
    if (r.error) return kabarkan(r.error.message);
    kabarkan('Urutan disimpan.');
    muat();
  }

  function geser(i, arah) {
    const a = daftar.map((k) => k.nama);
    const j = i + arah;
    if (j < 0 || j >= a.length) return;
    const tmp = a[i]; a[i] = a[j]; a[j] = tmp;
    susun(a);
  }

  async function tambah() {
    const nama = baru.trim().replace(/\s+/g, ' ');
    if (nama.length < 2 || nama.length > 40) return kabarkan('Nama kategori harus 2 sampai 40 karakter.');
    if (daftar.some((k) => k.nama.toLowerCase() === nama.toLowerCase())) return kabarkan('Kategori "' + nama + '" sudah ada.');
    const urut = daftar.length ? Math.max.apply(null, daftar.map((k) => k.urut || 0)) + 1 : 1;
    const r = await getSupabase().from('categories').insert({ name: nama, sort: urut });
    if (r.error) return kabarkan('Gagal menambah: ' + r.error.message);
    setBaru('');
    kabarkan('Kategori "' + nama + '" ditambahkan.');
    muat();
  }

  async function ubahNama(lama) {
    const nama = prompt('Nama baru untuk "' + lama + '":', lama);
    if (nama === null) return;
    const r = await getSupabase().rpc('kategori_ubah_nama', { p_lama: lama, p_baru: nama });
    if (r.error) return kabarkan(r.error.message);
    kabarkan('Nama diubah. Artikel yang memakai nama lama ikut diperbarui.');
    muat();
  }

  async function hapusYa(nama) {
    if (!tujuan) return kabarkan('Pilih kategori tujuan dulu.');
    const r = await getSupabase().rpc('kategori_hapus', { p_nama: nama, p_pindah_ke: tujuan });
    if (r.error) return kabarkan(r.error.message);
    setBuka(null);
    kabarkan('Kategori "' + nama + '" dihapus. ' + (r.data || 0) + ' artikel dipindahkan ke "' + tujuan + '".');
    muat();
  }

  if (err) return <section className="rd-kotak"><p className="rd-err">{err}</p></section>;
  if (!daftar) return <section className="rd-kotak"><p className="rd-kotak-kosong">Memuat kategori…</p></section>;

  return (
    <section className="rd-kotak">
      <h2>Kategori</h2>
      <div className="rd-baris-aksi" style={{ marginBottom: 12 }}>
        <input type="text" placeholder="Nama kategori baru" value={baru}
          onChange={(e) => setBaru(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') tambah(); }} />
        <button type="button" className="btn-xs utama" onClick={tambah}>+ Tambah</button>
      </div>

      {daftar.length === 0 && <p className="rd-kotak-kosong">Belum ada kategori.</p>}
      {daftar.map((k, i) => (
        <article key={k.nama} className="rd-baris">
          <div className="rd-akses-atas">
            <span className="rd-baris-meta">{i + 1}</span>
            <div className="rd-akses-info">
              <p className="rd-baris-judul">{k.nama}</p>
              <p className="rd-baris-meta">{k.jumlah} artikel</p>
            </div>
          </div>
          <div className="rd-baris-aksi">
            <button type="button" className="btn-xs" disabled={i === 0} onClick={() => geser(i, -1)}>▲</button>
            <button type="button" className="btn-xs" disabled={i === daftar.length - 1} onClick={() => geser(i, 1)}>▼</button>
            <button type="button" className="btn-xs" onClick={() => ubahNama(k.nama)}>Ubah nama</button>
            <button type="button" className="btn-xs tolak" onClick={() => { setBuka(buka === k.nama ? null : k.nama); setTujuan(daftar.find((x) => x.nama !== k.nama).nama); }}>Hapus</button>
          </div>
          {buka === k.nama && (
            <div className="rd-baris-aksi">
              <span className="rd-baris-meta">{k.jumlah ? k.jumlah + ' artikel akan dipindahkan ke: ' : 'Pilih kategori tujuan: '}</span>
              <select className="rd-pilih" value={tujuan} onChange={(e) => setTujuan(e.target.value)}>
                {daftar.filter((x) => x.nama !== k.nama).map((x) => <option key={x.nama} value={x.nama}>{x.nama}</option>)}
              </select>
              <button type="button" className="btn-xs tolak" onClick={() => hapusYa(k.nama)}>Hapus kategori</button>
              <button type="button" className="btn-xs" onClick={() => setBuka(null)}>Batal</button>
            </div>
          )}
        </article>
      ))}
    </section>
  );
}

/* ---------- Zona PIN ---------- */

function KartuPin({ p, i, jumlah, kabarkan, muat }) {
  const bawaan = !!BAWAAN_PIN[p.kunci];
  const [judul, setJudul] = useState(p.judul || '');
  const [deskripsi, setDeskripsi] = useState(p.deskripsi || '');
  const [tujuan, setTujuan] = useState(p.tujuan || '');
  const [ukuran, setUkuran] = useState(p.ukuran || 'sedang');
  const [masa, setMasa] = useState('tetap');
  const [aktif, setAktif] = useState(!!p.aktif);
  const [busy, setBusy] = useState(false);

  const sudahLewat = p.berakhir_at && new Date(p.berakhir_at) < new Date();

  async function simpan() {
    if (judul.trim().length < 2) return kabarkan('Judul minimal 2 karakter.');
    if (p.kunci !== 'cuaca' && !tujuanValid(tujuan.trim())) return kabarkan('Tujuan harus alamat https://, awalan /, atau nama halaman .html.');

    const data = {
      judul: judul.trim(),
      deskripsi: deskripsi.trim() || null,
      ukuran,
      aktif,
      berakhir_at: berakhirDari(masa, p.berakhir_at),
    };
    if (p.kunci !== 'cuaca') data.tujuan = tujuan.trim() || null;

    setBusy(true);
    const r = await getSupabase().from('pin_kartu').update(data).eq('kunci', p.kunci);
    setBusy(false);
    if (r.error) return kabarkan('Gagal menyimpan: ' + r.error.message);
    kabarkan('PIN "' + data.judul + '" disimpan.');
    muat();
  }

  async function hapus() {
    if (!confirm('Hapus PIN ini dari Zona PIN?')) return;
    const r = await getSupabase().from('pin_kartu').delete().eq('kunci', p.kunci);
    if (r.error) return kabarkan('Gagal menghapus: ' + r.error.message);
    kabarkan('PIN dihapus.');
    muat();
  }

  return (
    <article className="rd-baris">
      <div className="rd-akses-atas">
        <div className="rd-pin-gambar">
          {p.gambar_url ? <img src={p.gambar_url} alt="" style={{ width: 120, height: 60, objectFit: 'cover', borderRadius: 10 }} /> : <span className="rd-baris-meta">Tanpa gambar</span>}
        </div>
        <div className="rd-akses-info">
          <p className="rd-baris-judul">{p.judul || p.kunci}</p>
          <p className="rd-baris-meta">
            {bawaan ? 'PIN bawaan' : 'PIN tambahan'} • {p.aktif ? 'Tampil' : 'Disembunyikan'}
            {sudahLewat ? ' • sudah lewat masa aktif' : ''}
            {' • masa aktif: '}{p.berakhir_at ? 'sampai ' + tglJam(p.berakhir_at) : 'selamanya'}
          </p>
        </div>
        <div className="rd-baris-aksi">
          <button type="button" className="btn-xs" disabled={i === 0} onClick={() => geserPin(p, i, -1, jumlah, kabarkan, muat)}>▲</button>
          <button type="button" className="btn-xs" disabled={i === jumlah - 1} onClick={() => geserPin(p, i, 1, jumlah, kabarkan, muat)}>▼</button>
        </div>
      </div>

            <label className="rd-label">Ganti gambar (otomatis dipotong 1200 × 630 px)
        <input type="file" accept="image/*" onChange={(e) => gantiGambar(p, e.target.files[0], kabarkan, muat, e.target)} />
      </label>
      <label className="rd-label">Judul<input type="text" value={judul} onChange={(e) => setJudul(e.target.value)} /></label>
      <label className="rd-label">Deskripsi singkat<input type="text" value={deskripsi} onChange={(e) => setDeskripsi(e.target.value)} /></label>
      {p.kunci !== 'cuaca' && (
        <label className="rd-label">Tujuan saat diklik<input type="text" value={tujuan} placeholder="contoh: /kategori/Politik atau https://..." onChange={(e) => setTujuan(e.target.value)} /></label>
      )}
      <div className="rd-baris-aksi">
        <label className="rd-label">Ukuran
          <select className="rd-pilih" value={ukuran} onChange={(e) => setUkuran(e.target.value)}>
            {UKURAN_PIN.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
          </select>
        </label>
        <label className="rd-label">Masa aktif
          <select className="rd-pilih" value={masa} onChange={(e) => setMasa(e.target.value)}>
            {MASA_PIN.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
          </select>
        </label>
        <label className="rd-cek"><input type="checkbox" checked={aktif} onChange={(e) => setAktif(e.target.checked)} /> Tampilkan</label>
      </div>
      <div className="rd-baris-aksi">
        <button type="button" className="btn-xs utama" disabled={busy} onClick={simpan}>Simpan</button>
        {!bawaan && <button type="button" className="btn-xs tolak" onClick={hapus}>Hapus</button>}
      </div>
    </article>
  );
}

async function gantiGambar(p, file, kabarkan, muat, input) {
  if (!file) return;
  if (!/^image\//.test(file.type)) { input.value = ''; return kabarkan('Pilih file gambar.'); }
  const sb = getSupabase();
  try {
    kabarkan('Mengunggah gambar…');
    const hasil = await potong(file, 1200, 630);
    const path = p.kunci + '-' + Date.now().toString(36) + '.' + hasil.ext;
    const up = await sb.storage.from('pin-kartu').upload(path, hasil.blob, {
      contentType: hasil.blob.type, cacheControl: '31536000', upsert: false,
    });
    if (up.error) throw new Error('Unggah gambar gagal: ' + up.error.message);
    const url = sb.storage.from('pin-kartu').getPublicUrl(path).data.publicUrl;
    const r = await sb.from('pin_kartu').update({ gambar_url: url }).eq('kunci', p.kunci);
    if (r.error) throw new Error('Gagal menyimpan gambar: ' + r.error.message);
    kabarkan('Gambar PIN diperbarui');
    muat();
  } catch (e) {
    kabarkan(e.message || 'Gagal mengganti gambar');
  } finally {
    input.value = '';
  }
}

async function geserPin(p, i, arah, jumlah, kabarkan, muat) {
  const sb = getSupabase();
  const r = await sb.from('pin_kartu').select('kunci,urutan').order('urutan', { ascending: true });
  if (r.error) return kabarkan('Gagal membaca urutan: ' + r.error.message);
  const daftar = r.data || [];
  const j = i + arah;
  if (j < 0 || j >= daftar.length) return;
  const baru = daftar.slice();
  const tmp = baru[i]; baru[i] = baru[j]; baru[j] = tmp;
  const hasil = await Promise.all(baru.map((x, k) =>
    sb.from('pin_kartu').update({ urutan: k + 1 }).eq('kunci', x.kunci)));
  const gagal = hasil.find((x) => x.error);
  if (gagal) return kabarkan('Gagal mengubah urutan: ' + gagal.error.message);
  muat();
}

export function ZonaPinRedaksi({ kabarkan }) {
  const [daftar, setDaftar] = useState(null);
  const [err, setErr] = useState('');
  const [baru, setBaru] = useState({ judul: '', deskripsi: '', tujuan: '', ukuran: 'sedang', masa: 'tetap', aktif: true, file: null });
  const [busy, setBusy] = useState(false);

  async function muat() {
    const r = await getSupabase().from('pin_kartu').select('*').order('urutan', { ascending: true });
    if (r.error) return setErr('Gagal memuat: ' + r.error.message);
    setErr('');
    setDaftar(r.data || []);
  }

  useEffect(() => { muat(); }, []);

  async function tambah() {
    const sb = getSupabase();
    if (baru.judul.trim().length < 2) return kabarkan('Judul minimal 2 karakter.');
    if (!baru.tujuan.trim() || !tujuanValid(baru.tujuan.trim())) return kabarkan('Isi tujuan: alamat https://, awalan /, atau nama halaman .html.');

    const kunci = 'pin-' + Date.now().toString(36);
    let gambarUrl = null;
    setBusy(true);
    try {
      if (baru.file) {
        if (!/^image\//.test(baru.file.type)) throw new Error('Pilih file gambar.');
        const hasil = await potong(baru.file, 1200, 630);
        const up = await sb.storage.from('pin-kartu').upload(kunci + '.' + hasil.ext, hasil.blob, {
          contentType: hasil.blob.type, cacheControl: '31536000', upsert: false,
        });
        if (up.error) throw new Error('Unggah gambar gagal: ' + up.error.message);
        gambarUrl = sb.storage.from('pin-kartu').getPublicUrl(kunci + '.' + hasil.ext).data.publicUrl;
      }

      const urutan = daftar && daftar.length ? Math.max.apply(null, daftar.map((p) => p.urutan || 0)) + 1 : 1;
      const r = await sb.from('pin_kartu').insert({
        kunci,
        judul: baru.judul.trim(),
        deskripsi: baru.deskripsi.trim() || null,
        tujuan: baru.tujuan.trim(),
        gambar_url: gambarUrl,
        ukuran: baru.ukuran,
        aktif: baru.aktif,
        berakhir_at: berakhirDari(baru.masa, null),
        urutan,
      });
      if (r.error) throw new Error('Gagal menambah PIN: ' + r.error.message);

      setBaru({ judul: '', deskripsi: '', tujuan: '', ukuran: 'sedang', masa: 'tetap', aktif: true, file: null });
      kabarkan('PIN "' + baru.judul.trim() + '" ditambahkan.');
      muat();
    } catch (e) {
      kabarkan(e.message || 'Gagal menambah PIN');
    } finally {
      setBusy(false);
    }
  }

  if (err) return <section className="rd-kotak"><p className="rd-err">{err}</p></section>;
  if (!daftar) return <section className="rd-kotak"><p className="rd-kotak-kosong">Memuat Zona PIN…</p></section>;

  return (
    <section className="rd-kotak">
      <h2>Zona PIN</h2>
      <p className="rd-catatan">PIN tampil di beranda sebagai kartu. Gambar otomatis dipotong 2:1 (1200 × 630 px).</p>

      {daftar.map((p, i) => (
        <KartuPin key={p.kunci + (p.updated_at || '')} p={p} i={i} jumlah={daftar.length} kabarkan={kabarkan} muat={muat} />
      ))}

      <article className="rd-baris" style={{ marginTop: 16 }}>
        <p className="rd-baris-judul">Tambah PIN</p>
        <label className="rd-label">Judul<input type="text" value={baru.judul} onChange={(e) => setBaru({ ...baru, judul: e.target.value })} /></label>
        <label className="rd-label">Deskripsi singkat<input type="text" value={baru.deskripsi} onChange={(e) => setBaru({ ...baru, deskripsi: e.target.value })} /></label>
        <label className="rd-label">Tujuan saat diklik<input type="text" value={baru.tujuan} placeholder="contoh: /kategori/Politik atau https://..." onChange={(e) => setBaru({ ...baru, tujuan: e.target.value })} /></label>
        <label className="rd-label">Gambar (opsional)<input type="file" accept="image/*" onChange={(e) => setBaru({ ...baru, file: e.target.files[0] || null })} /></label>
        <div className="rd-baris-aksi">
          <label className="rd-label">Ukuran
            <select className="rd-pilih" value={baru.ukuran} onChange={(e) => setBaru({ ...baru, ukuran: e.target.value })}>
              {UKURAN_PIN.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
            </select>
          </label>
          <label className="rd-label">Masa aktif
            <select className="rd-pilih" value={baru.masa} onChange={(e) => setBaru({ ...baru, masa: e.target.value })}>
              {MASA_PIN.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
            </select>
          </label>
          <label className="rd-cek"><input type="checkbox" checked={baru.aktif} onChange={(e) => setBaru({ ...baru, aktif: e.target.checked })} /> Tampilkan</label>
        </div>
        <div className="rd-baris-aksi">
          <button type="button" className="btn-xs utama" disabled={busy} onClick={tambah}>+ Tambah PIN</button>
        </div>
      </article>
    </section>
  );
}

/* ---------- Notifikasi ---------- */

export function NotifikasiRedaksi({ profil, goTab }) {
  const [naskah, setNaskah] = useState(null);
  const [komen, setKomen] = useState(null);
  const [err, setErr] = useState('');
  const staf = STATUS_PER_PERAN[profil.role];

  useEffect(() => {
    (async () => {
      const sb = getSupabase();
      const qNaskah = staf
        ? sb.from('articles').select('id,title,status,author_name,category,created_at')
            .in('status', staf).is('deleted_at', null).order('created_at', { ascending: false }).limit(50)
        : Promise.resolve({ data: [] });
      const qKomen = sb.from('comments').select('id,guest_name,body,created_at')
        .eq('status', 'menunggu').order('created_at', { ascending: false }).limit(50);
      const [a, b] = await Promise.all([qNaskah, qKomen]);
      if (a.error || b.error) return setErr('Gagal memuat notifikasi. Coba lagi sebentar lagi.');
      setNaskah(a.data || []);
      setKomen(b.data || []);
    })();
  }, []);

  if (!staf) return <section className="rd-kotak"><p className="rd-kotak-kosong">Halaman ini untuk redaksi.</p></section>;
  if (err) return <section className="rd-kotak"><p className="rd-err">{err}</p></section>;
  if (!naskah || !komen) return <section className="rd-kotak"><p className="rd-kotak-kosong">Memuat notifikasi…</p></section>;

  return (
    <>
      <section className="rd-kotak">
        <h2>Naskah perlu tindakan ({naskah.length})</h2>
        {naskah.length === 0 && <p className="rd-kotak-kosong">Tidak ada naskah yang menunggu tindakan kamu.</p>}
        {naskah.map((a) => (
          <article key={a.id} className="rd-baris rd-tautan-baris" role="button" tabIndex={0}
            onClick={() => goTab('naskah')} onKeyDown={(e) => { if (e.key === 'Enter') goTab('naskah'); }}>
            <p className="rd-baris-judul">{a.title || '(Tanpa judul)'}</p>
            <p className="rd-baris-meta">{LABEL_NASKAH[a.status] || a.status} • {a.category || 'Umum'} • {a.author_name || 'Redaksi'} • {tgl(a.created_at)}</p>
          </article>
        ))}
      </section>

      <section className="rd-kotak">
        <h2>Komentar menunggu persetujuan ({komen.length})</h2>
        {komen.length === 0 && <p className="rd-kotak-kosong">Tidak ada komentar yang menunggu persetujuan.</p>}
        {komen.map((c) => (
          <article key={c.id} className="rd-baris rd-tautan-baris" role="button" tabIndex={0}
            onClick={() => goTab('komentar')} onKeyDown={(e) => { if (e.key === 'Enter') goTab('komentar'); }}>
            <p className="rd-baris-judul">{c.guest_name}: {(c.body || '').slice(0, 120)}</p>
            <p className="rd-baris-meta">{tglJam(c.created_at)}</p>
          </article>
        ))}
      </section>
    </>
  );
}

/* ---------- Profil Saya ---------- */

export function ProfilSaya({ profil, kabarkan, onProfilBaru }) {
  const [nama, setNama] = useState(profil.full_name || '');
  const [desk, setDesk] = useState(profil.desk || '');
  const [sBaru, setSBaru] = useState('');
  const [sUlang, setSUlang] = useState('');
  const [stat, setStat] = useState(null);
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState('');

  useEffect(() => {
    (async () => {
      const sb = getSupabase();
      const s = await sb.auth.getSession();
      setEmail((s.data && s.data.session && s.data.session.user.email) || '');
      const a = await sb.from('articles').select('id,status').eq('author_id', profil.id).limit(1000);
      const data = a.data || [];
      setStat({
        terbit: data.filter((x) => x.status === 'terbit').length,
        draf: data.filter((x) => x.status !== 'terbit').length,
      });
    })();
  }, [profil.id]);

  async function simpanProfil(e) {
    e.preventDefault();
    if (nama.trim().length < 2) return kabarkan('Nama minimal 2 huruf');
    setBusy(true);
    const r = await getSupabase().from('profiles').update({ full_name: nama.trim(), desk: desk.trim() || null }).eq('id', profil.id);
    setBusy(false);
    if (r.error) return kabarkan('Gagal simpan: ' + r.error.message);
    onProfilBaru({ ...profil, full_name: nama.trim(), desk: desk.trim() || null });
    kabarkan('Profil tersimpan');
  }

  async function gantiFoto(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return kabarkan('Pilih gambar JPG, PNG, atau WebP.');
    if (file.size > 2 * 1024 * 1024) return kabarkan('Ukuran foto maksimal 2 MB.');
    const sb = getSupabase();
    try {
      kabarkan('Mengunggah foto…');
      const hasil = await potong(file, 480, 480);
      const path = 'avatars/' + profil.id + '/' + Date.now() + '.' + hasil.ext;
      const up = await sb.storage.from('articles').upload(path, hasil.blob, {
        contentType: hasil.blob.type, cacheControl: '31536000', upsert: false,
      });
      if (up.error) throw new Error('Unggah foto gagal: ' + up.error.message);
      const url = sb.storage.from('articles').getPublicUrl(path).data.publicUrl;
      const r = await sb.rpc('perbarui_profil_sendiri', { p_full_name: null, p_username: null, p_avatar_url: url });
      if (r.error) throw new Error(r.error.message);
      onProfilBaru({ ...profil, avatar_url: url });
      kabarkan('Foto profil diperbarui');
    } catch (err) {
      kabarkan('Gagal: ' + (err.message || err));
    } finally {
      e.target.value = '';
    }
  }

  async function gantiSandi(e) {
    e.preventDefault();
    if (sBaru.length < 8) return kabarkan('Kata sandi minimal 8 karakter');
    if (sBaru !== sUlang) return kabarkan('Ulangan kata sandi tidak sama');
    setBusy(true);
    const r = await getSupabase().auth.updateUser({ password: sBaru });
    setBusy(false);
    if (r.error) return kabarkan('Gagal ubah sandi: ' + r.error.message);
    setSBaru('');
    setSUlang('');
    kabarkan('Kata sandi berhasil diperbarui');
  }

  const inisial = (profil.full_name || profil.username || '?').trim().charAt(0).toUpperCase();
  const NAMA_JABATAN = { direktur: 'Direktur', pemred: 'Pemimpin Redaksi', redaktur: 'Redaktur', editor: 'Editor', reporter: 'Reporter', kontributor: 'Kontributor' };
  const jabatan = NAMA_JABATAN[profil.role] || profil.role || 'Kontributor';
  const hariAktif = profil.created_at ? Math.max(1, Math.floor((Date.now() - new Date(profil.created_at).getTime()) / 86400000) + 1) : null;

  return (
    <>
      <section className="rd-kotak">
        <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
          {profil.avatar_url
            ? <img className="rd-av-foto rd-av-sedang" src={profil.avatar_url} alt="" />
            : <span className="rd-av rd-av-sedang">{inisial}</span>}
          <div>
            <p className="rd-baris-judul">{profil.full_name || profil.username}</p>
            <p className="rd-baris-meta">@{profil.username}</p>
          </div>
          <label className="btn-xs" style={{ cursor: 'pointer' }}>
            Ubah foto profil
            <input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={gantiFoto} />
          </label>
        </div>
        <div className="rd-chips" style={{ marginTop: 14 }}>
          <span className="rd-chip">{jabatan}</span>
        </div>
        {stat && (
          <div className="rd-stat-grid">
            <div className="rd-stat-kotak"><b>{stat.terbit}</b><span>Berita terbit</span></div>
            <div className="rd-stat-kotak"><b>{stat.draf}</b><span>Draf / proses</span></div>
            <div className="rd-stat-kotak"><b>{hariAktif ? hariAktif + ' hari' : '-'}</b><span>Aktif sejak {profil.created_at ? tgl(profil.created_at) : '-'}</span></div>
          </div>
        )}
      </section>

      <section className="rd-kotak">
        <h2>Data profil</h2>
        <form onSubmit={simpanProfil} noValidate>
          <label className="rd-label">Nama lengkap<input type="text" value={nama} onChange={(e) => setNama(e.target.value)} /></label>
          <label className="rd-label">Deskripsi singkat<input type="text" value={desk} placeholder="Peran atau deskripsi singkat" onChange={(e) => setDesk(e.target.value)} /></label>
          <label className="rd-label">Email <small>(tidak bisa diubah di sini)</small><input type="email" value={email} disabled /></label>
          <div className="rd-baris-aksi"><button type="submit" className="btn-xs utama" disabled={busy}>Simpan profil</button></div>
        </form>
      </section>

      <section className="rd-kotak">
        <h2>Ubah kata sandi</h2>
        <p className="rd-catatan">Minimal 8 karakter.</p>
        <form onSubmit={gantiSandi} noValidate>
          <label className="rd-label">Kata sandi baru<input type="password" autoComplete="new-password" value={sBaru} onChange={(e) => setSBaru(e.target.value)} /></label>
          <label className="rd-label">Ulangi kata sandi baru<input type="password" autoComplete="new-password" value={sUlang} onChange={(e) => setSUlang(e.target.value)} /></label>
          <div className="rd-baris-aksi"><button type="submit" className="btn-xs utama" disabled={busy}>Perbarui kata sandi</button></div>
        </form>
      </section>

      <BerkasKaryawan profil={profil} kabarkan={kabarkan} />
    </>
  );
}
