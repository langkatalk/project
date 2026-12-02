'use client';

import '../styles/overview.css';
import { useEffect, useState } from 'react';
import { getSupabase } from '../../lib/supabase';

const HARI = { harian: 1, mingguan: 7, bulanan: 30, tahunan: 365 };
const JEDA_MS = 5000;

function jadiJson(x) {
  return JSON.stringify(x);
}

function waktuJkt(iso) {
  if (!iso) return '-';
  return new Date(iso).toLocaleString('id-ID', {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta',
  });
}

// Kelompokkan kunjungan per perangkat
function kelompokPerangkat(rows) {
  const peta = {};
  rows.forEach((r) => {
    if (!r.perangkat) return;
    const p = peta[r.perangkat] || { perangkat: r.perangkat, jumlah: 0, pertama: r.waktu, terakhir: r.waktu, halaman: r.target || '' };
    p.jumlah++;
    if (r.waktu < p.pertama) p.pertama = r.waktu;
    if (r.waktu > p.terakhir) { p.terakhir = r.waktu; p.halaman = r.target || p.halaman; }
    peta[r.perangkat] = p;
  });
  return Object.values(peta)
    .map((p) => {
      const durasiMs = new Date(p.terakhir) - new Date(p.pertama);
      // Banyak kunjungan dalam waktu sangat singkat: sering tes manual atau bot
      p.mencurigakan = p.jumlah >= 10 && durasiMs <= 5 * 60000;
      return p;
    })
    .sort((a, b) => b.jumlah - a.jumlah);
}

export default function PanelInteraksi({ mode = 'harian', dari: dariProp }) {
  const [suka, setSuka] = useState(null);
  const [komen, setKomen] = useState(null);
  const [perangkat, setPerangkat] = useState(null);
  const [buka, setBuka] = useState({});
  const [lihatPerangkat, setLihatPerangkat] = useState(false);
  const [pesan, setPesan] = useState('');

  useEffect(() => {
    const sb = getSupabase();
    if (!sb) return;
    let batal = false;
    const dari = dariProp || new Date(Date.now() - (HARI[mode] || 1) * 86400000).toISOString();

    async function muat() {
      const [l, c, k] = await Promise.all([
        sb.from('likes').select('article_id').gte('created_at', dari).limit(50000),
        sb.from('comments').select('id,article_id,guest_name,body,status,created_at')
          .gte('created_at', dari).order('created_at', { ascending: false }).limit(50),
        sb.from('kejadian').select('waktu,target,perangkat,jenis')
          .in('jenis', ['kunjungan', 'baca_artikel'])
          .gte('waktu', dari).order('waktu', { ascending: false }).limit(50000),
      ]);
      if (batal) return;
      const gagal = l.error || c.error || k.error;
      if (gagal) { setPesan('Belum bisa dimuat: ' + gagal.message); return; }

      const hitung = {};
      (l.data || []).forEach((x) => { hitung[x.article_id] = (hitung[x.article_id] || 0) + 1; });
      const idSuka = Object.keys(hitung).map(Number).sort((a, b) => hitung[b] - hitung[a]).slice(0, 10);
      const idKomen = (c.data || []).map((x) => x.article_id);
      const semuaId = [...new Set([...idSuka, ...idKomen])];

      const judul = {};
      if (semuaId.length) {
        const a = await sb.from('articles').select('id,title').in('id', semuaId);
        (a.data || []).forEach((x) => { judul[x.id] = x.title; });
      }
      if (batal) return;

      const sukaBaru = idSuka.map((id) => ({ id, title: judul[id] || 'Berita #' + id, jumlah: hitung[id] }));
      const komenBaru = (c.data || []).map((x) => ({ ...x, title: judul[x.article_id] || 'Berita #' + x.article_id }));
      const perangkatBaru = kelompokPerangkat(k.data || []);

      setSuka((lama) => (jadiJson(lama) === jadiJson(sukaBaru) ? lama : sukaBaru));
      setKomen((lama) => (jadiJson(lama) === jadiJson(komenBaru) ? lama : komenBaru));
      setPerangkat((lama) => (jadiJson(lama) === jadiJson(perangkatBaru) ? lama : perangkatBaru));
      setPesan('');
    }

    muat();
    const timer = setInterval(muat, JEDA_MS);
    return () => { batal = true; clearInterval(timer); };
  }, [mode, dariProp]);

  useEffect(() => {
    if (!lihatPerangkat) return;
    const esc = (e) => { if (e.key === 'Escape') setLihatPerangkat(false); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [lihatPerangkat]);

  async function ubahStatus(id, status) {
    const sb = getSupabase();
    const r = await sb.from('comments').update({ status }).eq('id', id);
    if (r.error) return setPesan('Gagal: ' + r.error.message);
    setKomen((daftar) => (daftar || []).map((x) => (x.id === id ? { ...x, status } : x)));
  }

  return (
    <div style={{ display: 'grid', gap: 16, marginTop: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <button type="button" className="ov-pill" onClick={() => setLihatPerangkat(true)}>
          Lihat daftar perangkat ({perangkat ? perangkat.length : '…'})
        </button>
      </div>

      <section className="ov-grafik">
        <div className="ov-grafik-atas"><b>Berita paling disukai</b></div>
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
        <div className="ov-grafik-atas"><b>Komentar terbaru</b></div>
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

      {lihatPerangkat && (
        <div className="bi-latar" role="dialog" aria-modal="true" aria-label="Daftar perangkat"
          onClick={(e) => { if (e.target === e.currentTarget) setLihatPerangkat(false); }}>
          <div className="bi-kaca" style={{ maxWidth: 720 }}>
            <div className="bi-atas">
              <h2>Daftar perangkat ({perangkat ? perangkat.length : 0})</h2>
              <button type="button" className="bi-tutup" onClick={() => setLihatPerangkat(false)} aria-label="Tutup">✕</button>
            </div>
            <p style={{ fontSize: 12, color: '#6b6890', margin: '0 0 12px' }}>
              Perangkat dikenali dari penyimpanan browser, bukan dari akun. Kode ditampilkan singkat.
              Tanda "Perlu dicek" muncul kalau perangkat membuka 10 halaman atau lebih dalam 5 menit.
            </p>
            {perangkat === null && <p className="ov-muat">Memuat…</p>}
            {perangkat && perangkat.length === 0 && <p className="ov-muat">Belum ada kunjungan pada periode ini.</p>}
            {perangkat && perangkat.length > 0 && (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                  <thead>
                    <tr style={{ textAlign: 'left', color: '#6b6890', borderBottom: '1px solid #EEEAFB' }}>
                      <th style={{ padding: '8px 6px' }}>Perangkat</th>
                      <th style={{ padding: '8px 6px' }}>Kunjungan</th>
                      <th style={{ padding: '8px 6px' }}>Pertama</th>
                      <th style={{ padding: '8px 6px' }}>Terakhir</th>
                      <th style={{ padding: '8px 6px' }}>Halaman terakhir</th>
                    </tr>
                  </thead>
                  <tbody>
                    {perangkat.map((p) => (
                      <tr key={p.perangkat} style={{ borderBottom: '1px solid #F4F1FF' }}>
                        <td style={{ padding: '8px 6px', fontFamily: 'monospace' }}>
                          {p.perangkat.slice(0, 8)}…
                          {p.mencurigakan && <span style={{ marginLeft: 6, color: '#b45309', fontWeight: 700 }}>Perlu dicek</span>}
                        </td>
                        <td style={{ padding: '8px 6px', fontWeight: 700 }}>{p.jumlah}</td>
                        <td style={{ padding: '8px 6px' }}>{waktuJkt(p.pertama)}</td>
                        <td style={{ padding: '8px 6px' }}>{waktuJkt(p.terakhir)}</td>
                        <td style={{ padding: '8px 6px', wordBreak: 'break-all' }}>{p.halaman}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
