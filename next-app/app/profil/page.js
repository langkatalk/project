'use client';
import { useEffect, useState } from 'react';
import { getSupabase, sbSiap } from '../../lib/supabase';

const UNGU = '#7c3aed', UNGU_TUA = '#5b21b6', BIRU = '#A5D8F0';

export default function ProfilPage() {
  const [profil, setProfil] = useState(null);
  const [artikel, setArtikel] = useState([]);
  const [pesan, setPesan] = useState('');
  const [sandi, setSandi] = useState({ baru: '', ulang: '' });
  const [sedangLoad, setSedangLoad] = useState(true);

  useEffect(() => {
    (async () => {
      const sb = getSupabase();
      if (!sb) { setSedangLoad(false); return; }
      const { data: sesi } = await sb.auth.getSession();
      const user = sesi?.session?.user;
      if (!user) { window.location.href = '/redaksi'; return; }
      const [p, a] = await Promise.all([
        sb.from('profiles').select('full_name,username,role,created_at,avatar_url').eq('id', user.id).maybeSingle(),
        sb.from('articles').select('status,published_at,deleted_at').eq('author_id', user.id).limit(1000),
      ]);
      setProfil(p.data || {});
      setArtikel(a.data || []);
      setSedangLoad(false);
    })();
  }, []);

  const hidup = artikel.filter((x) => !x.deleted_at);
  const terbit = hidup.filter((x) => x.status === 'terbit').length;
  const revisi = hidup.filter((x) => x.status === 'revisi').length;
  const sampah = artikel.filter((x) => x.deleted_at).length;
  const persenTerbit = hidup.length ? Math.round((terbit / hidup.length) * 100) : 0;
  const hariAktif = profil?.created_at
    ? Math.max(1, Math.floor((Date.now() - new Date(profil.created_at).getTime()) / 86400000) + 1)
    : 0;

  const sekarang = new Date();
  const dataGrafik = [...Array(6)].map((_, i) => {
    const d = new Date(sekarang.getFullYear(), sekarang.getMonth() - (5 - i), 1);
    const kunci = d.toISOString().slice(0, 7);
    return {
      kunci,
      label: d.toLocaleDateString('id-ID', { month: 'short' }),
      jumlah: artikel.filter((x) => x.status === 'terbit' && (x.published_at || '').slice(0, 7) === kunci).length,
    };
  });
  const maks = Math.max(1, ...dataGrafik.map((d) => d.jumlah));

  async function gantiSandi(e) {
    e.preventDefault();
    if (sandi.baru.length < 8) { setPesan('Kata sandi minimal 8 karakter'); return; }
    if (sandi.baru !== sandi.ulang) { setPesan('Ulangan kata sandi tidak sama'); return; }
    const { error } = await getSupabase().auth.updateUser({ password: sandi.baru });
    setPesan(error ? 'Gagal: ' + error.message : 'Kata sandi berhasil diperbarui');
    if (!error) setSandi({ baru: '', ulang: '' });
  }

  if (!sbSiap) return <p style={{ padding: 24 }}>Koneksi database belum siap.</p>;
  if (sedangLoad) return <p style={{ padding: 24 }}>Memuat profil…</p>;

  return (
    <main style={{ maxWidth: 980, margin: '0 auto', padding: '24px 16px', background: 'linear-gradient(135deg,#F5F0FF,#EAF4FF)', minHeight: '100vh' }}>
      <h1 style={{ color: UNGU_TUA, fontSize: 24, margin: '0 0 16px' }}>Dashboard Saya</h1>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))', gap: 14 }}>
        <Kartu judul="Total Tulisan" nilai={hidup.length} />
        <Kartu judul="Terbit" nilai={terbit} sub={persenTerbit + '% dari tulisan'} />
        <Kartu judul="Revisi (sekarang)" nilai={revisi} />
        <Kartu judul="Dihapus / Ditolak" nilai={sampah} />
        <Kartu judul="Hari Sejak Bergabung" nilai={hariAktif} />
      </div>

      <section style={kotak}>
        <h2 style={judul}>Terbit per Bulan (6 bulan terakhir)</h2>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 14, height: 160 }}>
          {dataGrafik.map((d) => (
            <div key={d.kunci} style={{ flex: 1, textAlign: 'center' }}>
              <div style={{ height: 120, display: 'flex', alignItems: 'flex-end' }}>
                <div style={{ width: '100%', height: (d.jumlah / maks) * 100 + '%', minHeight: d.jumlah ? 4 : 0, background: `linear-gradient(${UNGU},${BIRU})`, borderRadius: '8px 8px 0 0' }} />
              </div>
              <small style={{ color: '#6b7280' }}>{d.label} ({d.jumlah})</small>
            </div>
          ))}
        </div>
      </section>

      <section style={kotak}>
        <h2 style={judul}>Ganti Kata Sandi</h2>
        <form onSubmit={gantiSandi} style={{ display: 'grid', gap: 10, maxWidth: 360 }}>
          <input type="password" placeholder="Kata sandi baru (min 8)" value={sandi.baru} onChange={(e) => setSandi({ ...sandi, baru: e.target.value })} style={input} />
          <input type="password" placeholder="Ulangi kata sandi baru" value={sandi.ulang} onChange={(e) => setSandi({ ...sandi, ulang: e.target.value })} style={input} />
          <button type="submit" style={tombol}>Perbarui Kata Sandi</button>
        </form>
        {pesan && <p style={{ marginTop: 10, color: UNGU_TUA }}>{pesan}</p>}
      </section>
    </main>
  );
}

function Kartu({ judul, nilai, sub }) {
  return (
    <div style={{ background: 'rgba(255,255,255,.85)', border: '1px solid #fff', borderRadius: 18, padding: 16, boxShadow: '0 10px 30px rgba(95,63,200,.10)' }}>
      <div style={{ color: UNGU_TUA, fontWeight: 700, fontSize: 13 }}>{judul}</div>
      <div style={{ color: UNGU, fontSize: 32, fontWeight: 800 }}>{nilai}</div>
      {sub && <small style={{ color: '#6b7280' }}>{sub}</small>}
    </div>
  );
}

const kotak = { background: 'rgba(255,255,255,.85)', borderRadius: 18, padding: 18, marginTop: 14, boxShadow: '0 10px 30px rgba(95,63,200,.10)' };
const judul = { fontSize: 17, color: UNGU_TUA, margin: '0 0 12px' };
const input = { height: 44, border: '1.5px solid #e5e7eb', borderRadius: 12, padding: '0 12px', font: 'inherit' };
const tombol = { height: 44, border: 0, borderRadius: 12, background: UNGU, color: '#fff', fontWeight: 700, cursor: 'pointer' };
