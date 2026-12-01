'use client';

// Ruang Redaksi: masuk, lupa dan atur ulang kata sandi, sesi 20 menit, dan kerangka menu sesuai peran.

import '../styles/dashboard.css';
import { useEffect, useState } from 'react';
import { getSupabase } from '../../lib/supabase';
import IsiRedaksi from './IsiRedaksi';

const REGEX_EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const NAMA_PERAN = {
  direktur: 'Direktur', pemred: 'Pemimpin Redaksi', redaktur: 'Redaktur',
  editor: 'Editor', reporter: 'Reporter', kontributor: 'Kontributor',
};
const STAF = ['direktur', 'pemred', 'redaktur', 'editor'];
const KUNCI_AKTIF = 'lk_aktif_terakhir';
const BATAS_MS = 20 * 60 * 1000;

function menuUntuk(r) {
const m = [{ id: 'overview', nama: 'Overview' }, { id: 'naskah', nama: 'Naskah' }];
  if (STAF.includes(r)) m.push({ id: 'komentar', nama: 'Komentar' }, { id: 'notifikasi', nama: 'Notifikasi' });
  if (r === 'direktur' || r === 'pemred') m.push({ id: 'iklan', nama: 'Iklan' });
  if (r === 'direktur') {
    m.push(
      { id: 'lpse', nama: 'LPSE' },
      { id: 'pengguna', nama: 'Manajemen Akses' },
      { id: 'pengaturan', nama: 'Pengaturan Situs' },
      { id: 'zona', nama: 'Zona PIN' },
      { id: 'kategori', nama: 'Kategori' },
      { id: 'log', nama: 'Log Aktivitas' },
    );
  }
  if (r === 'direktur' || r === 'pemred') {
    m.push(
      { id: 'breaking', nama: 'Breaking News' },
      { id: 'halaman', nama: 'Halaman Legal' },
    );
  }
    m.push({ id: 'profil', nama: 'Profil Saya' });  
  return m;
}

function catatAktif() {
  try { localStorage.setItem(KUNCI_AKTIF, String(Date.now())); } catch (e) {}
}

async function ambilProfil(sb, userId) {
  const r = await sb.from('profiles')
    .select('id,username,full_name,role,is_active,avatar_url')
    .eq('id', userId)
    .maybeSingle();
  return r.data || null;
}

export default function RedaksiClient() {
  const [mode, setMode] = useState('cek'); // cek | masuk | sandi | app
  const [profil, setProfil] = useState(null);
  const [tab, setTab] = useState('overview');
  const [err, setErr] = useState('');
  const [toast, setToast] = useState('');
  const [masuk, setMasuk] = useState({ email: '', sandi: '', busy: false });
  const [baru, setBaru] = useState({ a: '', b: '', err: '', busy: false });

  function kabarkan(p) {
    setToast(p);
    setTimeout(() => setToast(''), 2800);
  }

  async function muatProfil(user) {
    const sb = getSupabase();
    let p = await ambilProfil(sb, user.id);

    // Akun baru dari formulir daftar penulis: buat profilnya saat pertama masuk
    if (!p) {
      const meta = user.user_metadata || {};
      if (meta.username && meta.full_name) {
        const buat = await sb.rpc('daftar_penulis', {
          p_username: meta.username, p_full_name: meta.full_name, p_avatar_url: null,
        });
        if (!buat.error) p = await ambilProfil(sb, user.id);
      }
    }

    if (!p) {
      await sb.auth.signOut();
      setErr('Profil akun belum tersedia. Hubungi direktur.');
      setMode('masuk');
      return;
    }
    if (p.is_active === false) {
      await sb.auth.signOut();
      setErr('Akun kamu sedang dinonaktifkan.');
      setMode('masuk');
      return;
    }
    catatAktif();
    setProfil(p);
    setMode('app');
  }

  // Cek sesi saat halaman dibuka, dan deteksi tautan reset kata sandi dari email
  useEffect(() => {
    const sb = getSupabase();
    const pemulihan = window.location.hash.indexOf('type=recovery') !== -1;
    if (pemulihan) setMode('sandi');

    if (!sb) {
      setErr('Koneksi ke database belum siap.');
      if (!pemulihan) setMode('masuk');
      return;
    }

    const { data: langganan } = sb.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') setMode('sandi');
    });

    (async () => {
      const s = await sb.auth.getSession();
      const user = s.data && s.data.session && s.data.session.user;
      if (pemulihan) return;
      if (!user) return setMode('masuk');
      await muatProfil(user);
    })();

    return () => langganan.subscription.unsubscribe();
  }, []);

  // Logout otomatis setelah 20 menit tanpa aktivitas
  useEffect(() => {
    if (mode !== 'app') return;
    catatAktif();
    const kejadian = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll', 'click'];
    kejadian.forEach((e) => document.addEventListener(e, catatAktif, { passive: true, capture: true }));

    const periksa = setInterval(async () => {
      const t = Number(localStorage.getItem(KUNCI_AKTIF) || 0);
      if (t > 0 && Date.now() - t > BATAS_MS) {
        const sb = getSupabase();
        if (sb) await sb.auth.signOut();
        localStorage.removeItem(KUNCI_AKTIF);
        alert('Sesi berakhir karena tidak ada aktivitas selama 20 menit. Silakan masuk lagi.');
        setProfil(null);
        setMode('masuk');
      }
    }, 30000);

    return () => {
      kejadian.forEach((e) => document.removeEventListener(e, catatAktif, { capture: true }));
      clearInterval(periksa);
    };
  }, [mode]);

  async function kirimMasuk(e) {
    e.preventDefault();
    setErr('');
    const sb = getSupabase();
    if (!sb) return setErr('Koneksi ke database belum siap.');

    const email = masuk.email.trim().toLowerCase();
    if (!REGEX_EMAIL.test(email)) return setErr('Email belum benar.');
    if (!masuk.sandi) return setErr('Kata sandi belum diisi.');

    setMasuk((m) => ({ ...m, busy: true }));
    const r = await sb.auth.signInWithPassword({ email, password: masuk.sandi });
    setMasuk((m) => ({ ...m, busy: false, sandi: '' }));

    if (r.error) {
      // Kadang sesi sudah terbentuk walau respons pertama terbaca gagal
      const ada = await sb.auth.getSession();
      if (ada.data && ada.data.session) return muatProfil(ada.data.session.user);

      const m = r.error.message || '';
      return setErr(
        /not confirmed/i.test(m) ? 'Email belum dikonfirmasi. Hubungi direktur.'
        : /rate|too many|429/i.test(m) ? 'Terlalu banyak percobaan masuk. Tunggu beberapa menit, lalu coba lagi.'
        : /invalid login/i.test(m) ? 'Email atau kata sandi salah.'
        : 'Gagal masuk: ' + m
      );
    }
    await muatProfil(r.data.user);
  }

  async function lupaSandi() {
    setErr('');
    const sb = getSupabase();
    const email = masuk.email.trim().toLowerCase();
    if (!REGEX_EMAIL.test(email)) return setErr('Isi email dulu, lalu klik "Lupa kata sandi".');
    const r = await sb.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin + '/redaksi',
    });
    if (r.error) return setErr('Tautan belum bisa dikirim. Coba lagi nanti.');
    kabarkan('Tautan reset dikirim ke email kamu');
  }

  async function simpanSandiBaru(e) {
    e.preventDefault();
    const sb = getSupabase();
    if (baru.a.length < 8) return setBaru((s) => ({ ...s, err: 'Kata sandi minimal 8 karakter.' }));
    if (baru.a !== baru.b) return setBaru((s) => ({ ...s, err: 'Konfirmasi kata sandi belum sama.' }));

    setBaru((s) => ({ ...s, busy: true, err: '' }));
    const r = await sb.auth.updateUser({ password: baru.a });
    if (r.error) return setBaru((s) => ({ ...s, busy: false, err: 'Gagal menyimpan: ' + r.error.message }));

    window.history.replaceState(null, '', window.location.pathname);
    await sb.auth.signOut();
    setBaru({ a: '', b: '', err: '', busy: false });
    setMode('masuk');
    kabarkan('Kata sandi berhasil diganti. Silakan masuk.');
  }

  async function keluar() {
    const sb = getSupabase();
    if (sb) await sb.auth.signOut();
    setProfil(null);
    setTab('naskah');
    setMode('masuk');
    kabarkan('Kamu sudah keluar');
  }

  // ----- Tampilan -----

  if (mode === 'cek') {
    return (
      <main className="rd-masuk">
        <section className="rd-kartu"><p className="rd-catatan">Memeriksa sesi…</p></section>
      </main>
    );
  }

  if (mode === 'sandi') {
    return (
      <main className="rd-masuk">
        <section className="rd-kartu">
          <h1 className="rd-judul">Atur Kata Sandi Baru</h1>
          <p className="rd-catatan">Buat kata sandi baru untuk akun kamu. Minimal 8 karakter.</p>
          <form onSubmit={simpanSandiBaru} noValidate>
            <label className="rd-label">Kata sandi baru
              <input type="password" autoComplete="new-password" placeholder="Minimal 8 karakter"
                value={baru.a} onChange={(e) => { const v = e.target.value; setBaru((s) => ({ ...s, a: v })); }} />
            </label>
            <label className="rd-label">Ulangi kata sandi baru
              <input type="password" autoComplete="new-password" placeholder="Ketik ulang"
                value={baru.b} onChange={(e) => { const v = e.target.value; setBaru((s) => ({ ...s, b: v })); }} />
            </label>
            <p className="rd-err">{baru.err}</p>
            <button type="submit" className="btn btn-utama rd-tombol-lebar" disabled={baru.busy}>Simpan kata sandi</button>
          </form>
        </section>
        <div className={'lk-toast' + (toast ? ' on' : '')} role="status">{toast}</div>
      </main>
    );
  }

  if (mode === 'masuk') {
    return (
      <main className="rd-masuk">
        <section className="rd-kartu">
          <h1 className="rd-judul">Masuk Redaksi</h1>
          <p className="rd-catatan">Masuk dengan akun tim Langkatalk.</p>
          <form onSubmit={kirimMasuk} noValidate>
            <label className="rd-label">Email
              <input type="email" autoComplete="username" placeholder="nama@email.com"
                value={masuk.email} onChange={(e) => { const v = e.target.value; setMasuk((m) => ({ ...m, email: v })); }} />
            </label>
            <label className="rd-label">Kata sandi
              <input type="password" autoComplete="current-password" placeholder="••••••••"
                value={masuk.sandi} onChange={(e) => { const v = e.target.value; setMasuk((m) => ({ ...m, sandi: v })); }} />
            </label>
            <p className="rd-err">{err}</p>
            <button type="submit" className="btn btn-utama rd-tombol-lebar" disabled={masuk.busy}>Masuk</button>
          </form>
          <button type="button" className="rd-tautan" onClick={lupaSandi}>Lupa kata sandi?</button>
        </section>
        <div className={'lk-toast' + (toast ? ' on' : '')} role="status">{toast}</div>
      </main>
    );
  }

  // mode app
  const menu = menuUntuk(profil.role);
  const aktif = menu.find((m) => m.id === tab) || menu[0];
  const peran = NAMA_PERAN[profil.role] || profil.role || 'Belum ada peran';
  const inisial = (profil.full_name || profil.username || '?').trim().charAt(0).toUpperCase();

  return (
    <>
      <header className="rd-header">
        <a className="rd-logo" href="/">
          <img src="/favicon.png" alt="" width={28} height={28} />
          <span><b>Ruang Redaksi</b><small>Langkatalk</small></span>
        </a>
<div className="rd-aksi-kanan">
  {STAF.includes(profil.role) && (
    <button type="button" className={'btn btn-kecil' + (aktif.id === 'notifikasi' ? ' btn-utama' : '')} onClick={() => setTab('notifikasi')}>Notifikasi</button>
  )}
  <a className="btn btn-utama btn-kecil" href="/tulis">+ Tulis</a>
  <button type="button" className="btn btn-keluar btn-kecil" onClick={keluar}>Keluar</button>
</div>
      </header>

      <main className="rd-app">
        <section className="rd-profil">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {profil.avatar_url
              ? <img className="rd-av-foto rd-av-sedang" src={profil.avatar_url} alt="" />
              : <span className="rd-av rd-av-sedang">{inisial}</span>}
            <div>
              <b>{profil.full_name || profil.username}</b>
              <small>@{profil.username}</small>
            </div>
          </div>
          <span className="rd-lencana-peran">{peran}</span>
        </section>

        <nav className="rd-tab" aria-label="Menu redaksi">
          {menu.filter((m) => m.id !== 'notifikasi').map((m) => (
            <button key={m.id} type="button" className={m.id === aktif.id ? 'on' : ''} onClick={() => setTab(m.id)}>
              {m.nama}
            </button>
          ))}
        </nav>

<section className="rd-isi">
  {['overview', 'lpse' , 'naskah', 'komentar', 'log', 'pengguna', 'breaking', 'iklan', 'halaman', 'pengaturan', 'kategori', 'zona', 'notifikasi', 'profil'].includes(aktif.id) ? (
    <IsiRedaksi tab={aktif.id} profil={profil} kabarkan={kabarkan} goTab={setTab} onProfilBaru={setProfil} />
  ) : (
    <section className="rd-kotak">
      <h2>{aktif.nama}</h2>
      <p className="rd-kotak-kosong">Menu ini sedang dipindah ke versi baru dan akan tersedia di tahap berikutnya.</p>
    </section>
  )}
</section>
      </main>

      <div className={'lk-toast' + (toast ? ' on' : '')} role="status">{toast}</div>
    </>
  );
}
