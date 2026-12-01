'use client';

import { useEffect, useState } from 'react';
import { getSupabase } from '../../lib/supabase';
import '../styles/lpse-kartu.css';
import '../styles/lpse-tabel.css';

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
        .order('tanggal_paket', { ascending: false, nullsFirst: false })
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

  const status = <span style={{ fontWeight: 700, color: '#B45309' }}>On Proses</span>;

  return (
    <div>
      <p className="pb-diperbarui">{total.toLocaleString('id-ID')} paket</p>

      <div className="pb-tabel-wrap">
        <table className="lk-tabel">
          <thead>
            <tr>
              <th className="lk-c-nama">Nama tender</th>
              <th className="lk-c-metode lk-hide-hp">Metode</th>
              <th className="lk-c-sumber lk-hide-hp">Sumber dana</th>
              <th className="lk-c-satuan lk-hide-hp">Satuan kerja</th>
              <th className="lk-c-tgl lk-hide-hp">Tanggal</th>
              <th className="lk-c-lokasi lk-hide-hp">Lokasi</th>
              <th className="lk-c-hps lk-angka">HPS / Pagu</th>
              <th className="lk-c-pemenang">Pemenang</th>
              <th className="lk-c-harga lk-angka">Harga terkoreksi</th>
            </tr>
          </thead>
          <tbody>
            {data.map((r) => {
              const k = r.kartu || {};
              const sudahKontrak = Boolean(k.pemenang);
              return (
                <tr key={r.kode}>
                  <td className="lk-c-nama">
                    <span className="lk-nama">{k.judul || r.nama_tampil}</span>
                    <span className="lk-kode">Kode {r.kode}</span>
                  </td>
                  <td className="lk-c-metode lk-hide-hp">{k.metode || '-'}</td>
                  <td className="lk-c-sumber lk-hide-hp">{k.sumber_dana || '-'}</td>
                  <td className="lk-c-satuan lk-hide-hp">{k.satuan_kerja || '-'}</td>
                  <td className="lk-c-tgl lk-hide-hp">{k.tanggal || '-'}</td>
                  <td className="lk-c-lokasi lk-hide-hp">{k.lokasi || '-'}</td>
                  <td className="lk-c-hps lk-hps">
                    {k.hps ? (
                      k.hps
                    ) : (
                      <>
                        {k.pagu || '-'}
                        <span className="lk-kecil" style={{ display: 'block', fontWeight: 400, fontSize: 10 }}>
                          pagu (HPS belum ada)
                        </span>
                      </>
                    )}
                  </td>
                  <td className="lk-c-pemenang">{sudahKontrak ? k.pemenang : status}</td>
                  <td className="lk-c-harga lk-angka">{sudahKontrak ? (k.harga || '-') : status}</td>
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
