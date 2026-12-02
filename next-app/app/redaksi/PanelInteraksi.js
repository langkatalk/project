'use client';

import '../styles/overview.css';
import { useEffect, useState } from 'react';
import { getSupabase } from '../../lib/supabase';

const HARI = { harian: 1, mingguan: 7, bulanan: 30, tahunan: 365 };
const JEDA_MS = 5000;

function jadiJson(x) {
  return JSON.stringify(x);
}

export default function PanelInteraksi({ mode = 'harian' }) {
  const [suka, setSuka] = useState(null); // [{ id, title, jumlah }]
  const [komen, setKomen] = useState(null); // [{ id, guest_name, body, status, created_at, title }]
  const [buka, setBuka] = useState({});
  const [pesan, setPesan] = useState('');

  useEffect(() => {
    const sb = getSupabase();
    if (!sb) return;
    let batal = false;
    const dari = new Date(Date.now() - (HARI[mode] || 1) * 86400000).toISOString();

    async function muat() {
      const [l, c] = await Promise.all([
        sb.from('likes').select('article_id').gte('created_at', dari).limit(50000),
        sb.from('comments').select('id,article_id,guest_name,body,status,created_at')
          .gte('created_at', dari).order('created_at', { ascending: false }).limit(50),
      ]);
      if (batal) return;
      if (l.error || c.error) { setPesan('Belum bisa dimuat: ' + (l.error || c.error).message); return; }

      // Hitung suka per berita
      const hitung = {};
      (l.data || []).forEach((x) => { hitung[x.article_id] = (hitung[x.article_id] || 0) + 1; });
      const idSuka = Object.keys(hitung).map(Number)
        .sort((a, b) => hitung[b] - hitung[a]).slice(0, 10);
      const idKomen = (c.data || []).map((x) => x.article_id);
      const semuaId = [...new Set([...idSuka, ...idKomen])];

      let judul = {};
      if (semuaId.length) {
        const a = await sb.from('articles').select('id,title').in('id', semuaId);
        (a.data || []).forEach((x) => { judul[x.id] = x.title; });
      }
      if (batal) return;

      const sukaBaru = idSuka.map((id) => ({ id, title: judul[id] || 'Berita #' + id, jumlah: hitung[id] }));
      const komenBaru = (c.data || []).map((x) => ({ ...x, title: judul[x.article_id] || 'Berita #' + x.article_id }));

      // Perbarui tampilan hanya kalau ada perubahan
      setSuka((lama) => (jadiJson(lama) === jadiJson(sukaBaru) ? lama : sukaBaru));
      setKomen((lama) => (jadiJson(lama) === jadiJson(komenBaru) ? lama : komenBaru));
      setPesan('');
    }

    muat();
    const timer = setInterval(muat, JEDA_MS);
    return () => { batal = true; clearInterval(timer); };
  }, [mode]);

  async function ubahStatus(id, status) {
    const sb = getSupabase();
    const r = await sb.from('comments').update({ status }).eq('id', id);
    if (r.error) return setPesan('Gagal: ' + r.error.message);
    setKomen((daftar) => (daftar || []).map((x) => (x.id === id ? { ...x, status } : x)));
  }

  return (
    <div className="ov-panel-dua" style={{ display: 'grid', gap: 16, gridTemplateColumns: '1fr', marginTop: 16 }}>
      <section className="ov-grafik">
        <div className="ov-grafik-atas">
          <b>Berita paling disukai</b>
        </div>
        {suka === null && <p className="ov-muat">Memuat…</p>}
        {suka && suka.length === 0 && <p className="ov-muat">Belum ada suka pada periode ini.</p>}
        {suka && suka.map((x, i) => (
          <div key={x.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '10px 0', borderBottom: '1px solid #EEEAFB' }}>
            <span style={{ fontSize: 14, color: '#161133' }}>{i + 1}. {x.title}</span>
            <b style={{ color: '#5A2FCF', whiteSpace: 'nowrap' }}>{x.jumlah} suka</b>
          </div>
        ))}
      </section>

      <section className="ov-grafik">
        <div className="ov-grafik-atas">
          <b>Komentar terbaru</b>
        </div>
        {pesan && <p className="ov-err">{pesan}</p>}
        {komen === null && <p className="ov-muat">Memuat…</p>}
        {komen && komen.length === 0 && <p className="ov-muat">Belum ada komentar pada periode ini.</p>}
        {komen && komen.map((c) => (
          <div key={c.id} style={{ padding: '12px 0', borderBottom: '1px solid #EEEAFB' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
              <b style={{ color: '#161133' }}>{c.guest_name}</b>
              <span style={{ fontSize: 12, color: '#6b6890' }}>
                {c.status === 'disetujui' ? 'Tampil' : c.status === 'ditolak' ? 'Disembunyikan' : 'Menunggu'}
              </span>
            </div>
            <p style={{ fontSize: 13, color: '#6b6890', margin: '4px 0' }}>Di berita: {c.title}</p>
            <p
              onClick={() => setBuka((b) => ({ ...b, [c.id]: !b[c.id] }))}
              style={{ margin: '4px 0', fontSize: 14, color: '#161133', cursor: 'pointer',
                overflow: buka[c.id] ? 'visible' : 'hidden', whiteSpace: buka[c.id] ? 'normal' : 'nowrap', textOverflow: 'ellipsis' }}
              title="Klik untuk melihat isi lengkap"
            >
              {c.body}
            </p>
            <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
              {c.status !== 'disetujui' && (
                <button type="button" className="ov-pill" onClick={() => ubahStatus(c.id, 'disetujui')}>Tampilkan</button>
              )}
              {c.status !== 'ditolak' && (
                <button type="button" className="ov-pill" onClick={() => ubahStatus(c.id, 'ditolak')}>Sembunyikan</button>
              )}
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
