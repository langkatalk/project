'use client';
import '../redaksi/shell.css';
import { useEffect, useState } from 'react';
import { getSupabase, sbSiap } from '../../lib/supabase';

const UNGU = '#7c3aed', UNGU_TUA = '#5b21b6', BIRU = '#A5D8F0', PASTEL = '#E9E4FF';
const LABEL = { draf: 'Draf', diajukan: 'Diajukan', disunting: 'Disunting', ditinjau: 'Ditinjau', revisi: 'Revisi', terbit: 'Terbit', arsip: 'Arsip' };
const MENU = [['dashboard', 'Dashboard'], ['naskah', 'Naskah Saya'], ['statistik', 'Statistik'], ['sandi', 'Ganti Sandi']];
const NAMA_MENU = { dashboard: 'Dashboard', naskah: 'Naskah Saya', statistik: 'Statistik', sandi: 'Ganti Sandi' };

export default function ProfilPage() {
  const [user, setUser] = useState(null);
  const [profil, setProfil] = useState({});
  const [artikel, setArtikel] = useState([]);
  const [menu, setMenu] = useState('dashboard');
  const [navBuka, setNavBuka] = useState(false);
  const [pesan, setPesan] = useState('');
  const [sandi, setSandi] = useState({ baru: '', ulang: '' });
  const [sibuk, setSibuk] = useState(false);
  const [siap, setSiap] = useState(false);

  async function muatUlang(id) {
    const sb = getSupabase();
    const [p, a] = await Promise.all([
      sb.from('profiles').select('full_name,username,role,created_at,avatar_url').eq('id', id).maybeSingle(),
      sb.from('articles').select('id,title,status,category,created_at,published_at,deleted_at').eq('author_id', id).order('created_at', { ascending: false }).limit(1000),
    ]);
    setProfil(p.data || {});
    setArtikel(a.data || []);
  }

  useEffect(() => {
    (async () => {
      const sb = getSupabase();
      if (!sb) { setSiap(true); return; }
      const { data: sesi } = await sb.auth.getSession();
      const u = sesi?.session?.user;
      if (!u) { window.location.href = '/redaksi'; return; }
      setUser(u);
      await muatUlang(u.id);
      setSiap(true);
    })();
  }, []);

  const hidup = artikel.filter((x) => !x.deleted_at);
  const terbit = hidup.filter((x) => x.status === 'terbit').length;
  const revisi = hidup.filter((x) => x.status === 'revisi').length;
  const sampah = artikel.filter((x) => x.deleted_at).length;
  const persen = hidup.length ? Math.round((terbit / hidup.length) * 100) : 0;
  const hari = profil.created_at ? Math.max(1, Math.floor((Date.now() - new Date(profil.created_at).getTime()) / 86400000) + 1) : 0;
  const inisial = ((profil.full_name || profil.username || '?').trim().charAt(0) || '?').toUpperCase();

  const sekarang = new Date();
  const grafik = [...Array(6)].map((_, i) => {
    const d = new Date(sekarang.getFullYear(), sekarang.getMonth() - (5 - i), 1);
    const k = d.toISOString().slice(0, 7);
    return { k, label: d.toLocaleDateString('id-ID', { month: 'short' }), jumlah: hidup.filter((x) => x.status === 'terbit' && (x.published_at || '').slice(0, 7) === k).length };
  });
  const maks = Math.max(1, ...grafik.map((g) => g.jumlah));

  async function unggahFoto(e) {
    const file = e.target.files && e.target.files[0];
    if (!file || !user) return;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) { setPesan('Pilih gambar JPG, PNG, atau WebP.'); return; }
    if (file.size > 2 * 1024 * 1024) { setPesan('Ukuran foto maksimal 2 MB.'); return; }
    setSibuk(true); setPesan('Mengunggah foto…');
    try {
      const sb = getSupabase();
      const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
      const path = 'avatars/' + user.id + '/' + Date.now() + '.' + ext;
      const up = await sb.storage.from('articles').upload(path, file, { contentType: file.type, cacheControl: '31536000', upsert: false });
      if (up.error) throw new Error(up.error.message);
      const url = sb.storage.from('articles').getPublicUrl(path).data.publicUrl;
      const r = await sb.rpc('perbarui_profil_sendiri', { p_full_name: null, p_username: null, p_avatar_url: url });
      if (r.error) throw new Error(r.error.message);
      setProfil({ ...profil, avatar_url: url });
      setPesan('Foto profil diperbarui');
    } catch (err) {
      setPesan('Gagal: ' + err.message);
    } finally {
      setSibuk(false);
      e.target.value = '';
    }
  }

  async function gantiSandi(e) {
    e.preventDefault();
    if (sandi.baru.length < 8) { setPesan('Kata sandi minimal 8 karakter'); return; }
    if (sandi.baru !== sandi.ulang) { setPesan('Ulangan kata sandi tidak sama'); return; }
    setSibuk(true);
    const { error } = await getSupabase().auth.updateUser({ password: sandi.baru });
    setSibuk(false);
    setPesan(error ? 'Gagal: ' + error.message : 'Kata sandi berhasil diperbarui');
    if (!error) setSandi({ baru: '', ulang: '' });
  }

  async function keluar() {
    await getSupabase().auth.signOut();
    window.location.href = '/redaksi';
  }

  if (!sbSiap) return <p style={{ padding: 24 }}>Koneksi database belum siap.</p>;
  if (!siap) return <p style={{ padding: 24 }}>Memuat profil…</p>;

  return (
    <div className="rd-shell">
      <aside className={'rd-side' + (navBuka ? ' rd-side-buka' : '')}>
        <a className="rd-side-logo" href="/">
          <img src="/favicon.png" alt="" width={32} height={32} />
          <span><b>Langkatalk</b><small>Profil Saya</small></span>
        </a>
        <button type="button" className="rd-hamburger" aria-expanded={navBuka} onClick={() => setNavBuka(!navBuka)}>
          <Ikon nama="menu" />
          <span>{navBuka ? 'Tutup' : NAMA_MENU[menu]}</span>
        </button>
        <nav className="rd-side-menu" aria-label="Menu profil">
          {MENU.map(([id, nama]) => (
            <button key={id} type="button" className={'rd-side-item' + (menu === id ? ' on' : '')}
              onClick={() => { setMenu(id); setPesan(''); setNavBuka(false); }}>
              <Ikon nama={id} />
              <span>{nama}</span>
            </button>
          ))}
          <label className="rd-side-item" style={{ cursor: 'pointer' }}>
            <Ikon nama="foto" />
            <span>Ubah Foto Profil</span>
            <input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={unggahFoto} disabled={sibuk} />
          </label>
          <a className="rd-side-item" href="/redaksi">
            <Ikon nama="kembali" />
            <span>Ruang Redaksi</span>
          </a>
        </nav>
        <button type="button" className="rd-side-item rd-side-keluar" onClick={keluar}>
          <Ikon nama="keluar" />
          <span>Keluar</span>
        </button>
      </aside>

      <div className="rd-konten">
        <header className="rd-atas">
          <h1 className="rd-atas-judul">{NAMA_MENU[menu]}</h1>
          <div className="rd-profil-kecil">
            {profil.avatar_url
              ? <img src={profil.avatar_url} alt="" style={{ width: 38, height: 38, borderRadius: 999, objectFit: 'cover' }} />
              : <Avatar inisial={inisial} />}
            <span>
              <b>{profil.full_name || profil.username || 'Akun'}</b>
              <small>{profil.role || ''}</small>
            </span>
          </div>
        </header>

        {menu === 'dashboard' && (<>
          <div style={gridKartu}>
            <Kartu judul="Total Tulisan" nilai={hidup.length} />
            <Kartu judul="Terbit" nilai={terbit} sub={persen + '% dari tulisan'} />
            <Kartu judul="Revisi (sekarang)" nilai={revisi} />
            <Kartu judul="Dihapus / Ditolak" nilai={sampah} />
            <Kartu judul="Hari Sejak Bergabung" nilai={hari} />
          </div>
          <Grafik grafik={grafik} maks={maks} />
        </>)}

        {menu === 'naskah' && (
          <section style={kotak}>
            {hidup.length === 0 && <p>Belum ada naskah.</p>}
            {hidup.map((a) => (
              <div key={a.id} style={{ padding: '10px 0', borderBottom: '1px solid #eee' }}>
                <b>{a.title || '(Tanpa judul)'}</b><br />
                <small style={{ color: '#6b7280' }}>{a.category || 'Umum'} • {LABEL[a.status] || a.status}</small>
                {a.status === 'revisi' && <a href={'/tulis?id=' + a.id} style={{ marginLeft: 10, color: UNGU }}>Perbaiki &amp; kirim ulang</a>}
              </div>
            ))}
          </section>
        )}

        {menu === 'statistik' && (<>
          <div style={gridKartu}>
            <Kartu judul="Total Tulisan" nilai={hidup.length} />
            <Kartu judul="Terbit" nilai={terbit} />
            <Kartu judul="Revisi" nilai={revisi} />
          </div>
          <Grafik grafik={grafik} maks={maks} />
        </>)}

        {menu === 'sandi' && (
          <section style={kotak}>
            <form onSubmit={gantiSandi} style={{ display: 'grid', gap: 10, maxWidth: 420 }}>
              <input type="password" placeholder="Kata sandi baru (min 8)" value={sandi.baru} onChange={(e) => setSandi({ ...sandi, baru: e.target.value })} style={input} />
              <input type="password" placeholder="Ulangi kata sandi baru" value={sandi.ulang} onChange={(e) => setSandi({ ...sandi, ulang: e.target.value })} style={input} />
              <button type="submit" disabled={sibuk} style={tombol}>Perbarui Kata Sandi</button>
            </form>
          </section>
        )}

        {pesan && <p style={{ marginTop: 12, color: UNGU_TUA }}>{pesan}</p>}
      </div>
    </div>
  );
}

function Avatar({ inisial }) {
  return (
    <span style={{ width: 38, height: 38, borderRadius: 999, background: `linear-gradient(135deg,${UNGU},${BIRU})`, color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800 }}>
      {inisial}
    </span>
  );
}

function Ikon({ nama }) {
  const gambar = {
    dashboard: <><rect x="3" y="3" width="7" height="7" rx="2" /><rect x="14" y="3" width="7" height="7" rx="2" /><rect x="3" y="14" width="7" height="7" rx="2" /><rect x="14" y="14" width="7" height="7" rx="2" /></>,
    naskah: <><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" /><path d="M14 3v6h6" /></>,
    statistik: <><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></>,
    sandi: <><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></>,
    foto: <><path d="M4 7h3l2-3h6l2 3h3v12H4z" /><circle cx="12" cy="13" r="3.5" /></>,
    kembali: <><path d="M19 12H5M11 6l-6 6 6 6" /></>,
    keluar: <><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="M16 17l5-5-5-5" /><path d="M21 12H9" /></>,
    menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  };
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {gambar[nama] || gambar.dashboard}
    </svg>
  );
}

function Kartu({ judul, nilai, sub }) {
  return (
    <div style={{ background: 'rgba(255,255,255,.9)', border: '1px solid #fff', borderRadius: 18, padding: 16, boxShadow: '0 10px 30px rgba(95,63,200,.10)' }}>
      <div style={{ color: UNGU_TUA, fontWeight: 700, fontSize: 13 }}>{judul}</div>
      <div style={{ color: UNGU, fontSize: 30, fontWeight: 800 }}>{nilai}</div>
      {sub && <small style={{ color: '#6b7280' }}>{sub}</small>}
    </div>
  );
}

function Grafik({ grafik, maks }) {
  return (
    <section style={kotak}>
      <h2 style={judul}>Terbit per Bulan (6 bulan terakhir)</h2>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10, height: 180 }}>
        {grafik.map((d) => (
          <div key={d.k} style={{ flex: 1, minWidth: 0, textAlign: 'center' }}>
            <div style={{ height: 140, display: 'flex', alignItems: 'flex-end' }}>
              <div style={{ width: '100%', height: (d.jumlah / maks) * 100 + '%', minHeight: d.jumlah ? 4 : 0, background: `linear-gradient(${UNGU},${BIRU})`, borderRadius: '8px 8px 0 0' }} />
            </div>
            <small style={{ color: '#6b7280', fontSize: 11 }}>{d.label} ({d.jumlah})</small>
          </div>
        ))}
      </div>
    </section>
  );
}

const kotak = { background: 'rgba(255,255,255,.9)', borderRadius: 18, padding: 18, marginTop: 14, boxShadow: '0 10px 30px rgba(95,63,200,.10)' };
const judul = { fontSize: 17, color: UNGU_TUA, margin: '0 0 12px' };
const gridKartu = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: 12 };
const input = { height: 44, border: '1.5px solid #e5e7eb', borderRadius: 12, padding: '0 12px', font: 'inherit', width: '100%', boxSizing: 'border-box' };
const tombol = { height: 44, border: 0, borderRadius: 12, background: UNGU, color: '#fff', fontWeight: 700, cursor: 'pointer' };
