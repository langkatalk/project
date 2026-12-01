'use client';

import { useEffect, useState } from 'react';
import { getSupabase } from '../../lib/supabase';
import '../styles/lpse-kartu.css';

const PER_HALAMAN = 10;

export default function LpseKartu({ jenis }) {
  const [hal, setHal] = useState(0);
  const [data, setData] = useState(null);
  const [total, setTotal] = useState(0);
  const [err, setErr] = useState('');

  const totalHal = Math.max(1, Math.ceil(total / PER_HALAMAN));

  useEffect(() => {
    let batal = false;
    (async () => {
      const sb = getSupabase();
      if (!sb) { setErr('Koneksi ke database belum siap.'); return; }
      const r = await sb.from('lpse_paket')
        .select('kode, nama_tampil, kartu', { count: 'exact' })
        .eq('jenis', jenis)
        .order('dimasukkan_pada', { ascending: false })
        .range(hal * PER_HALAMAN, hal * PER_HALAMAN + PER_HALAMAN - 1);
      if (batal) return;
      if (r.error) { setErr('Data belum bisa dimuat. Coba lagi sebentar lagi.'); return; }
      setErr('');
      setData(r.data || []);
      setTotal(r.count || 0);
    })();
    return () => { batal = true; };
  }, [jenis, hal]);

  function pindah(ke) {
    if (ke < 0 || ke >= totalHal || ke === hal) return;
    setData(null);
    setHal(ke);
  }

  if (err) return <p className="pb-penjelasan">{err}</p>;
  if (!data) return <p className="pb-penjelasan">Memuat paket…</p>;
  if (data.length === 0) return <p className="pb-penjelasan">Belum ada paket.</p>;

  const kecil = { fontSize: 12, color: '#5b5478' };
  const status = <span style={{ fontWeight: 700, color: '#B45309' }}>On Proses</span>;

  return (
    <div>
      <p className="pb-diperbarui">{total.toLocaleString('id-ID')} paket</p>

      <div className="pb-tabel-wrap">
        <table className="pb-tabel" style={{ minWidth: 1000 }}>
          <thead>
            <tr>
              <th>Nama tender</th>
              <th>Metode</th>
              <th>Sumber dana</th>
              <th>Satuan kerja</th>
              <th>Tanggal</th>
              <th>Lokasi</th>
              <th style={{ textAlign: 'right' }}>Pagu</th>
              <th>Pemenang</th>
              <th style={{ textAlign: 'right' }}>Harga terkoreksi</th>
            </tr>
          </thead>
          <tbody>
            {data.map((r) => {
              const k = r.kartu || {};
              const sudahKontrak = Boolean(k.pemenang);
              return (
                <tr key={r.kode}>
                  <td>
                    <b>{k.judul || r.nama_tampil}</b>
                    <br />
                    <span style={kecil}>Kode {r.kode}</span>
                  </td>
                  <td>{k.metode || '-'}</td>
                  <td>{k.sumber_dana || '-'}</td>
                  <td>{k.satuan_kerja || '-'}</td>
                  <td>{k.tanggal || '-'}</td>
                  <td>{k.lokasi || '-'}</td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{k.pagu || '-'}</td>
                  <td>{sudahKontrak ? k.pemenang : status}</td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                    {sudahKontrak ? (k.harga || '-') : status}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <nav className="lk-pagi" aria-label="Halaman paket">
        <button type="button" className="lk-tombol" onClick={() => pindah(hal - 1)} disabled={hal === 0}>
          ‹ Sebelumnya
        </button>
        <span className="lk-info">Halaman {hal + 1} dari {totalHal}</span>
        <button type="button" className="lk-tombol" onClick={() => pindah(hal + 1)} disabled={hal >= totalHal - 1}>
          Next ›
        </button>
      </nav>
    </div>
  );
}
