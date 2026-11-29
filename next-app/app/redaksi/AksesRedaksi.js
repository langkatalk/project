'use client';

// Manajemen Akses: daftar pengguna, ubah jabatan, nonaktifkan, reset sandi, detail,
// buat akun (direktur), dan usulan akun (pemred mengusulkan, direktur memutuskan).

import { useEffect, useState } from 'react';
import { getSupabase } from '../../lib/supabase';

const REGEX_EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const NAMA_PERAN = {
  direktur: 'Direktur', pemred: 'Pemimpin Redaksi', redaktur: 'Redaktur',
  editor: 'Editor', reporter: 'Reporter', kontributor: 'Kontributor',
};
const JABATAN = ['direktur', 'pemred', 'redaktur', 'editor', 'reporter', 'kontributor'];
const MEJA = ['Investigasi', 'Ruang Gelap', 'Politik', 'Panggung', 'Ekonomi Gelap', 'Opini'];
const STATUS_LABEL = { aktif: 'Aktif', nonaktif: 'Nonaktif', menunggu: 'Menunggu Konfirmasi', ditangguhkan: 'Ditangguhkan' };
const BADGE = {
  direktur: 'ba-direktur', pemred: 'ba-pemred', redaktur: 'ba-redaktur',
  editor: 'ba-editor', reporter: 'ba-reporter', kontributor: 'ba-kontributor',
};

function statusDari(u) {
  return u.status_akun || (u.is_active === false ? 'nonaktif' : 'aktif');
}

function tgl(d) {
  return d ? new Date(d).toLocaleDateString('id-ID', {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta',
  }) : '';
}

async function tokenSaya() {
  const s = await getSupabase().auth.getSession();
  return s.data && s.data.session ? s.data.session.access_token : null;
}

async function kirimBuatAkun(v) {
  const token = await tokenSaya();
  if (!token) throw new Error('Sesi berakhir. Masuk ulang.');
  const r = await fetch('/api/buat-akun', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
    body: JSON.stringify(v),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.pesan || 'Gagal membuat akun.');
  return j;
}

function Dialog({ judul, children, onTutup, onSimpan, simpanTeks, busy, err }) {
  return (
    <div className="rd-modal-bg" onClick={(e) => { if (e.target === e.currentTarget) onTutup(); }}>
      <div className="rd-modal" role="dialog" aria-modal="true">
        <h2>{judul}</h2>
        {children}
        {err && <p className="rd-err">{err}</p>}
        <div className="rd-tombol-baris" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn-xs" onClick={onTutup}>{onSimpan ? 'Batal' : 'Tutup'}</button>
          {onSimpan && (
            <button type="button" className="btn-xs utama" disabled={busy} onClick={onSimpan}>
              {simpanTeks || 'Simpan'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default function AksesRedaksi({ profil, kabarkan }) {
  const direktur = profil.role === 'direktur';
  const [pengguna, setPengguna] = useState(null);
  const [usulan, setUsulan] = useState([]);
  const [err, setErr] = useState('');
  const [cari, setCari] = useState('');
  const [fPeran, setFPeran] = useState('');
  const [fStatus, setFStatus] = useState('');
  const [dlg, setDlg] = useState(null);
  const [isi, setIsi] = useState({});
  const [dErr, setDErr] = useState('');
  const [busy, setBusy] = useState(false);

  function set(k, v) { setIsi((p) => ({ ...p, [k]: v })); }

  async function muat() {
    const sb = getSupabase();
    if (!sb) return setErr('Koneksi ke database belum siap.');
    const r = await sb.from('profiles')
      .select('id,username,full_name,role,is_active,status_akun,avatar_url,desk,email,created_at')
      .order('created_at', { ascending: true });
    if (r.error) return setErr('Gagal memuat pengguna: ' + r.error.message);
    setErr('');
    setPengguna(r.data || []);
    const u = await sb.from('usulan_akses')
      .select('id,dibuat_at,dibuat_oleh,data,alasan,status,catatan_putusan')
      .order('dibuat_at', { ascending: false })
      .limit(50);
    setUsulan(u.error ? [] : (u.data || []));
  }

  useEffect(() => { muat(); }, []);

  function bukaDialog(jenis, target) {
    setIsi({ role: jenis === 'usul' ? 'reporter' : 'kontributor', desk: '' });
    setDErr('');
    setDlg({ jenis, target });
  }

  function tutup() { setDlg(null); }

  async function simpanDialog() {
    const sb = getSupabase();
    const { jenis, target } = dlg;
    const alasan = (isi.alasan || '').trim();
    setDErr('');
    setBusy(true);
    try {
      if (jenis === 'buat') {
        const v = {
          full_name: (isi.nama || '').trim(),
          username: (isi.user || '').trim().toLowerCase(),
          email: (isi.email || '').trim().toLowerCase(),
          password: isi.sandi || '',
          role: isi.role,
          desk: isi.desk || null,
          alasan,
        };
        if (v.full_name.length < 3) throw new Error('Nama minimal 3 karakter.');
        if (alasan.length < 10) throw new Error('Alasan minimal 10 karakter.');
        const j = await kirimBuatAkun(v);
        tutup(); kabarkan(j.pesan); return muat();
      }

      if (jenis === 'usul') {
        if (alasan.length < 10) throw new Error('Alasan minimal 10 karakter.');
        const r = await sb.rpc('ajukan_buat_akun', {
          p_nama: (isi.nama || '').trim(),
          p_username: (isi.user || '').trim().toLowerCase(),
          p_email: (isi.email || '').trim().toLowerCase(),
          p_role: isi.role,
          p_desk: isi.desk || null,
          p_alasan: alasan,
        });
        if (r.error) throw new Error(r.error.message);
        tutup(); kabarkan('Usulan dikirim ke direktur'); return muat();
      }

      if (jenis === 'jabatan') {
        if (alasan.length < 10) throw new Error('Alasan minimal 10 karakter.');
        const r = await sb.rpc('atur_jabatan', { p_target: target.id, p_role: isi.role, p_alasan: alasan });
        if (r.error) throw new Error(r.error.message);
        tutup(); kabarkan('Jabatan diubah'); return muat();
      }

      if (jenis === 'status') {
        if (alasan.length < 10) throw new Error('Alasan minimal 10 karakter.');
        const aktifNanti = statusDari(target) !== 'aktif';
        const r = await sb.rpc('atur_status_akun', { p_target: target.id, p_aktif: aktifNanti, p_alasan: alasan });
        if (r.error) throw new Error(r.error.message);
        tutup(); kabarkan('Status akun diperbarui'); return muat();
      }

      if (jenis === 'setujui') {
        if ((isi.sandi || '').length < 8) throw new Error('Kata sandi awal minimal 8 karakter.');
        const d = target.data || {};
        const j = await kirimBuatAkun({
          full_name: d.nama, username: d.username, email: d.email,
          password: isi.sandi, role: d.role, desk: d.desk || null, alasan: target.alasan,
        });
        const p = await sb.rpc('putuskan_usulan', { p_id: target.id, p_setuju: true, p_catatan: 'Akun sudah dibuat' });
        tutup();
        kabarkan(p.error ? 'Akun dibuat, tapi status usulan gagal diperbarui: ' + p.error.message : j.pesan);
        return muat();
      }

      if (jenis === 'tolak') {
        const c = (isi.catatan || '').trim();
        if (c.length < 10) throw new Error('Alasan penolakan minimal 10 karakter.');
        const r = await sb.rpc('putuskan_usulan', { p_id: target.id, p_setuju: false, p_catatan: c });
        if (r.error) throw new Error(r.error.message);
        tutup(); kabarkan('Usulan ditolak'); return muat();
      }
    } catch (e) {
      setDErr(e.message || String(e));
    } finally {
      setBusy(false);
    }
  }

  async function lihatDetail(u) {
    const sb = getSupabase();
    const r = await sb.rpc('data_pribadi_pengguna', { p_id: u.id });
    const d = (!r.error && r.data && r.data[0]) || null;
    setDlg({ jenis: 'detail', target: u, data: d, gagal: r.error ? r.error.message : '' });
  }

  async function resetSandi(u) {
    if (!u.email) return kabarkan('Email pengguna kosong');
    if (!confirm('Kirim link reset kata sandi ke ' + u.email + '?')) return;
    const r = await getSupabase().auth.resetPasswordForEmail(u.email, {
      redirectTo: window.location.origin + '/redaksi',
    });
    kabarkan(r.error ? 'Gagal: ' + r.error.message : 'Link reset dikirim ke email pengguna');
  }

  if (err) return <p className="rd-err">{err}</p>;
  if (!pengguna) return <p className="rd-kotak-kosong">Memuat pengguna…</p>;

  const q = cari.trim().toLowerCase();
  const daftar = pengguna.filter((u) => {
    if (q && [u.full_name, u.username, u.email].join(' ').toLowerCase().indexOf(q) === -1) return false;
    if (fPeran && u.role !== fPeran) return false;
    if (fStatus && statusDari(u) !== fStatus) return false;
    return true;
  });

  const pilihanRole = direktur ? JABATAN : ['kontributor', 'reporter'];

  return (
    <section className="rd-kotak">
      <div className="rd-akses-judul">
        <h2>Manajemen Akses</h2>
        {direktur
          ? <button type="button" className="btn btn-utama btn-kecil" onClick={() => bukaDialog('buat')}>+ Buat Akun</button>
          : <button type="button" className="btn btn-utama btn-kecil" onClick={() => bukaDialog('usul')}>+ Usulkan Akun</button>}
      </div>

      <div className="rd-filter-baris">
        <input type="search" placeholder="Cari nama, email, atau username" value={cari} onChange={(e) => setCari(e.target.value)} />
        <select value={fPeran} onChange={(e) => setFPeran(e.target.value)}>
          <option value="">Semua jabatan</option>
          {JABATAN.map((k) => <option key={k} value={k}>{NAMA_PERAN[k]}</option>)}
        </select>
        <select value={fStatus} onChange={(e) => setFStatus(e.target.value)}>
          <option value="">Semua status</option>
          {Object.keys(STATUS_LABEL).map((k) => <option key={k} value={k}>{STATUS_LABEL[k]}</option>)}
        </select>
      </div>

      {daftar.length === 0 && <p className="rd-kotak-kosong">Tidak ada pengguna yang cocok.</p>}
      {daftar.map((u) => {
        const saya = u.id === profil.id;
        const status = statusDari(u);
        const inisial = (u.full_name || u.username || '?').trim().charAt(0).toUpperCase();
        return (
          <article key={u.id} className="rd-baris rd-akses">
            <div className="rd-akses-atas">
              {u.avatar_url
                ? <img className="rd-av-foto" src={u.avatar_url} alt="" />
                : <span className="rd-av">{inisial}</span>}
              <div className="rd-akses-info">
                <p className="rd-baris-judul">
                  {u.full_name || '(Tanpa nama)'} {saya && <span className="rd-baris-meta">(Kamu)</span>}
                </p>
                <p className="rd-baris-meta">@{u.username || '-'} • {u.email || '-'}</p>
              </div>
              <span className={'rd-badge ' + (BADGE[u.role] || '')}>{NAMA_PERAN[u.role] || u.role}</span>
            </div>
            <div className="rd-akses-meta">
              <span className={'rd-status ' + status}>{STATUS_LABEL[status] || status}</span>
              <span className="rd-baris-meta">Bergabung {tgl(u.created_at)}</span>
            </div>
            {direktur && !saya && (
              <div className="rd-baris-aksi">
                <select className="rd-pilih" aria-label="Ubah jabatan" value={u.role}
                  onChange={(e) => { setIsi({ role: e.target.value }); setDErr(''); setDlg({ jenis: 'jabatan', target: u }); }}>
                  {JABATAN.map((k) => <option key={k} value={k}>{NAMA_PERAN[k]}</option>)}
                </select>
                <button type="button" className="btn-xs" onClick={() => lihatDetail(u)}>Detail</button>
                <button type="button" className="btn-xs" onClick={() => { setIsi({}); setDErr(''); setDlg({ jenis: 'status', target: u }); }}>
                  {status === 'aktif' ? 'Nonaktifkan' : 'Aktifkan'}
                </button>
                <button type="button" className="btn-xs" onClick={() => resetSandi(u)}>Reset sandi</button>
              </div>
            )}
          </article>
        );
      })}

      {direktur && usulan.length > 0 && (
        <section className="rd-kotak" style={{ marginTop: 16 }}>
          <h2>Usulan akun</h2>
          {usulan.map((x) => {
            const d = x.data || {};
            const pengaju = pengguna.find((p) => String(p.id) === String(x.dibuat_oleh));
            return (
              <article key={x.id} className="rd-baris">
                <p className="rd-baris-judul">{d.nama || '-'} <span className="rd-baris-meta">@{d.username || '-'}</span></p>
                <p className="rd-baris-meta">Jabatan: {NAMA_PERAN[d.role] || d.role || '-'} • Meja: {d.desk || '-'}</p>
                <p className="rd-baris-meta">Diusulkan oleh {pengaju ? (pengaju.full_name || pengaju.username) : 'Tidak diketahui'} • {tgl(x.dibuat_at)}</p>
                <p className="rd-baris-meta">Alasan: {x.alasan || '-'}</p>
                <div><span className={'rd-status ' + (x.status === 'menunggu' ? 'menunggu' : x.status === 'disetujui' ? 'aktif' : 'ditangguhkan')}>{x.status}</span></div>
                {x.catatan_putusan && <p className="rd-baris-meta">Catatan direktur: {x.catatan_putusan}</p>}
                {x.status === 'menunggu' && (
                  <div className="rd-baris-aksi">
                    <button type="button" className="btn-xs setuju" onClick={() => { setIsi({}); setDErr(''); setDlg({ jenis: 'setujui', target: x }); }}>Setujui & buat akun</button>
                    <button type="button" className="btn-xs tolak" onClick={() => { setIsi({}); setDErr(''); setDlg({ jenis: 'tolak', target: x }); }}>Tolak</button>
                  </div>
                )}
              </article>
            );
          })}
        </section>
      )}

      {dlg && dlg.jenis === 'buat' && (
        <Dialog judul="Buat Akun Baru" onTutup={tutup} onSimpan={simpanDialog} busy={busy} err={dErr} simpanTeks="Buat akun">
          <label className="rd-label">Nama lengkap<input value={isi.nama || ''} onChange={(e) => set('nama', e.target.value)} /></label>
          <label className="rd-label">Nama pengguna (huruf kecil, angka, titik, garis bawah)<input value={isi.user || ''} onChange={(e) => set('user', e.target.value)} /></label>
          <label className="rd-label">Email<input type="email" value={isi.email || ''} onChange={(e) => set('email', e.target.value)} /></label>
          <label className="rd-label">Kata sandi awal (minimal 8 karakter)<input type="password" autoComplete="new-password" value={isi.sandi || ''} onChange={(e) => set('sandi', e.target.value)} /></label>
          <label className="rd-label">Jabatan
            <select value={isi.role} onChange={(e) => set('role', e.target.value)}>
              {pilihanRole.map((k) => <option key={k} value={k}>{NAMA_PERAN[k]}</option>)}
            </select>
          </label>
          <label className="rd-label">Meja
            <select value={isi.desk} onChange={(e) => set('desk', e.target.value)}>
              <option value="">(tidak ada)</option>
              {MEJA.map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
          </label>
          <label className="rd-label">Alasan (wajib, minimal 10 karakter)<textarea value={isi.alasan || ''} onChange={(e) => set('alasan', e.target.value)} /></label>
        </Dialog>
      )}

      {dlg && dlg.jenis === 'usul' && (
        <Dialog judul="Usulkan Akun Baru" onTutup={tutup} onSimpan={simpanDialog} busy={busy} err={dErr} simpanTeks="Kirim usulan">
          <label className="rd-label">Nama lengkap<input value={isi.nama || ''} onChange={(e) => set('nama', e.target.value)} /></label>
          <label className="rd-label">Nama pengguna<input value={isi.user || ''} onChange={(e) => set('user', e.target.value)} /></label>
          <label className="rd-label">Email<input type="email" value={isi.email || ''} onChange={(e) => set('email', e.target.value)} /></label>
          <label className="rd-label">Jabatan
            <select value={isi.role} onChange={(e) => set('role', e.target.value)}>
              {pilihanRole.map((k) => <option key={k} value={k}>{NAMA_PERAN[k]}</option>)}
            </select>
          </label>
          <label className="rd-label">Meja
            <select value={isi.desk} onChange={(e) => set('desk', e.target.value)}>
              <option value="">(tidak ada)</option>
              {MEJA.map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
          </label>
          <label className="rd-label">Alasan (wajib, minimal 10 karakter)<textarea value={isi.alasan || ''} onChange={(e) => set('alasan', e.target.value)} /></label>
        </Dialog>
      )}

      {dlg && dlg.jenis === 'jabatan' && (
        <Dialog judul="Ubah jabatan" onTutup={tutup} onSimpan={simpanDialog} busy={busy} err={dErr} simpanTeks="Ubah jabatan">
          <p className="rd-baris-meta">{dlg.target.full_name || dlg.target.username}</p>
          <p className="rd-baris-meta">Jabatan lama: {NAMA_PERAN[dlg.target.role] || dlg.target.role}</p>
          <p className="rd-baris-meta">Jabatan baru: {NAMA_PERAN[isi.role] || isi.role}</p>
          <label className="rd-label">Alasan (wajib, minimal 10 karakter)<textarea value={isi.alasan || ''} onChange={(e) => set('alasan', e.target.value)} /></label>
        </Dialog>
      )}

      {dlg && dlg.jenis === 'status' && (
        <Dialog judul={(statusDari(dlg.target) === 'aktif' ? 'Nonaktifkan' : 'Aktifkan') + ' akun'} onTutup={tutup} onSimpan={simpanDialog} busy={busy} err={dErr}>
          <p className="rd-baris-meta">{dlg.target.full_name || dlg.target.username}</p>
          <label className="rd-label">Alasan (wajib, minimal 10 karakter)<textarea value={isi.alasan || ''} onChange={(e) => set('alasan', e.target.value)} /></label>
        </Dialog>
      )}

      {dlg && dlg.jenis === 'setujui' && (
        <Dialog judul="Setujui usulan akun" onTutup={tutup} onSimpan={simpanDialog} busy={busy} err={dErr} simpanTeks="Buat akun">
          <p className="rd-baris-meta">{dlg.target.data && dlg.target.data.nama} (@{dlg.target.data && dlg.target.data.username})</p>
          <label className="rd-label">Kata sandi awal (minimal 8 karakter)<input type="password" autoComplete="new-password" value={isi.sandi || ''} onChange={(e) => set('sandi', e.target.value)} /></label>
        </Dialog>
      )}

      {dlg && dlg.jenis === 'tolak' && (
        <Dialog judul="Tolak usulan akun" onTutup={tutup} onSimpan={simpanDialog} busy={busy} err={dErr} simpanTeks="Tolak">
          <label className="rd-label">Alasan penolakan (wajib, minimal 10 karakter)<textarea value={isi.catatan || ''} onChange={(e) => set('catatan', e.target.value)} /></label>
        </Dialog>
      )}

      {dlg && dlg.jenis === 'detail' && (
        <Dialog judul={'Detail: ' + (dlg.target.full_name || dlg.target.username)} onTutup={tutup}>
          <p className="rd-baris-meta">Email: {dlg.target.email || '-'}</p>
          <p className="rd-baris-meta">Meja: {dlg.target.desk || '-'}</p>
          <p className="rd-baris-meta">Bergabung: {tgl(dlg.target.created_at)}</p>
          {dlg.data
            ? <>
                <p className="rd-baris-meta">No. HP: {dlg.data.phone || '-'}</p>
                <p className="rd-baris-meta">Tanggal lahir: {dlg.data.birth_date || '-'}</p>
                <p className="rd-baris-meta">Alamat: {dlg.data.address || '-'}</p>
              </>
            : <p className="rd-err">Data pribadi belum bisa dibaca{dlg.gagal ? ': ' + dlg.gagal : ''}</p>}
        </Dialog>
      )}
    </section>
  );
}
