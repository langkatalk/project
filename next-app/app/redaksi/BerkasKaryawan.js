'use client';

// Berkas karyawan di Profil Saya: unggah, lihat, dan hapus (hapus hanya direktur).

import { useEffect, useState } from 'react';
import { getSupabase } from '../../lib/supabase';

const JENIS = ['KTP', 'Kartu Keluarga', 'NPWP', 'Rekening Bank', 'Kontrak Kerja', 'SK Pengangkatan', 'Lainnya'];
const TIPE = ['application/pdf', 'image/jpeg', 'image/png'];
const MAKS = 5 * 1024 * 1024;

function tgl(d) {
  return d ? new Date(d).toLocaleDateString('id-ID', {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta',
  }) : '';
}

export default function BerkasKaryawan({ profil, kabarkan }) {
  const [daftar, setDaftar] = useState(null);
  const [jenis, setJenis] = useState(JENIS[0]);
  const [busy, setBusy] = useState(false);
  const direktur = profil.role === 'direktur';

  async function muat() {
    const sb = getSupabase();
    const r = await sb.from('berkas_karyawan')
      .select('id,jenis,nama_file,path,ukuran_kb,dibuat_at')
      .eq('profile_id', profil.id)
      .order('dibuat_at', { ascending: false });
    if (r.error) return kabarkan('Gagal memuat berkas: ' + r.error.message);
    setDaftar(r.data || []);
  }

  useEffect(() => { muat(); }, [profil.id]);

  async function unggah(e) {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    if (!TIPE.includes(file.type)) return kabarkan('Format harus PDF, JPG, atau PNG.');
    if (file.size > MAKS) return kabarkan('Ukuran maksimal 5 MB.');

    const sb = getSupabase();
    const namaAman = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const path = profil.id + '/' + Date.now() + '-' + namaAman;

    setBusy(true);
    const up = await sb.storage.from('berkas-karyawan').upload(path, file, {
      contentType: file.type, upsert: false,
    });
    if (up.error) {
      setBusy(false);
      return kabarkan('Unggah gagal: ' + up.error.message);
    }
    const ins = await sb.from('berkas_karyawan').insert({
      profile_id: profil.id,
      jenis,
      nama_file: file.name,
      path,
      ukuran_kb: Math.round(file.size / 1024),
      diunggah_oleh: profil.id,
    });
    setBusy(false);
    if (ins.error) {
      await sb.storage.from('berkas-karyawan').remove([path]);
      return kabarkan('Gagal mencatat berkas: ' + ins.error.message);
    }
    kabarkan('Berkas tersimpan');
    muat();
  }

  async function buka(b) {
    const sb = getSupabase();
    const r = await sb.storage.from('berkas-karyawan').createSignedUrl(b.path, 300);
    if (r.error) return kabarkan('Gagal membuka: ' + r.error.message);
    window.open(r.data.signedUrl, '_blank', 'noopener');
  }

  async function hapus(b) {
    if (!confirm('Hapus berkas "' + b.nama_file + '"?')) return;
    const sb = getSupabase();
    await sb.storage.from('berkas-karyawan').remove([b.path]);
    const r = await sb.from('berkas_karyawan').delete().eq('id', b.id);
    if (r.error) return kabarkan('Gagal menghapus: ' + r.error.message);
    kabarkan('Berkas dihapus');
    muat();
  }

  return (
    <section className="rd-kotak">
      <h2>Berkas karyawan</h2>
      <p className="rd-catatan">
        Berkas di sini hanya bisa dilihat kamu dan direktur. Format PDF, JPG, atau PNG, maksimal 5 MB.
      </p>

      <div className="rd-baris-aksi" style={{ marginBottom: 12 }}>
        <select className="rd-pilih" value={jenis} onChange={(e) => setJenis(e.target.value)} aria-label="Jenis berkas">
          {JENIS.map((j) => <option key={j} value={j}>{j}</option>)}
        </select>
        <label className="btn-xs utama" style={{ cursor: busy ? 'wait' : 'pointer' }}>
          {busy ? 'Mengunggah…' : '+ Unggah berkas'}
          <input type="file" accept="application/pdf,image/jpeg,image/png" hidden disabled={busy} onChange={unggah} />
        </label>
      </div>

      {daftar === null && <p className="rd-kotak-kosong">Memuat berkas…</p>}
      {daftar && daftar.length === 0 && <p className="rd-kotak-kosong">Belum ada berkas yang diunggah.</p>}
      {daftar && daftar.map((b) => (
        <article key={b.id} className="rd-baris">
          <p className="rd-baris-judul">{b.jenis}</p>
          <p className="rd-baris-meta">{b.nama_file} • {b.ukuran_kb} KB • {tgl(b.dibuat_at)}</p>
          <div className="rd-baris-aksi">
            <button type="button" className="btn-xs" onClick={() => buka(b)}>Buka</button>
            {direktur && <button type="button" className="btn-xs tolak" onClick={() => hapus(b)}>Hapus</button>}
          </div>
        </article>
      ))}
    </section>
  );
}
