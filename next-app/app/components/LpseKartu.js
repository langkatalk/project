'use client';

import { useEffect, useState } from 'react';
import { getSupabase } from '../../lib/supabase';
import '../styles/lpse-kartu.css';

const PER_HALAMAN = 16;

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

  return (
    <div>
      <p className="pb-diperbarui">{total.toLocaleString('id-ID')} paket</p>

      <div className="lk-grid-kartu">
        {data.map((r) => {
          const k = r.kartu || {};
          const sudahKontrak = Boolean(k.pemenang);
          return (
            <article key={r.kode} className="lk-kartu-lpse">
              <h3 className="lk-kartu-judul">{k.judul || r.nama_tampil}</h3>
              {k.sumber_dana && <p className="lk-kartu-kecil">Sumber dana: {k.sumber_dana}</p>}
              {k.tanggal && <p className="lk-kartu-kecil">Dibuat: {k.tanggal}</p>}
              {k.satuan_kerja && <p className="lk-kartu-kecil">{k.satuan_kerja}</p>}
              {k.metode && <p className="lk-kartu-kecil-sekali">{k.metode}</p>}
              {k.tahun_anggaran && <p className="lk-kartu-kecil">{k.tahun_anggaran}</p>}
              <p className="lk-kartu-besar">{k.pagu || '-'}</p>
              {k.lokasi && <p className="lk-kartu-kecil">{k.lokasi}</p>}
              <p className="lk-kartu-besar">{sudahKontrak ? k.pemenang : 'On Proses'}</p>
              <p className="lk-kartu-besar">{sudahKontrak ? k.harga : 'On Proses'}</p>
              {sudahKontrak && k.alamat && <p className="lk-kartu-kecil">{k.alamat}</p>}
            </article>
          );
        })}
      </div>

      <nav className="lp-pagi" aria-label="Halaman kartu">
        <button type="button" className="lp-glass" onClick={() => pindah(hal - 1)} disabled={hal === 0}
          aria-label="Halaman sebelumnya">‹ Sebelumnya</button>
        <span className="lp-info">Halaman {hal + 1} dari {totalHal}</span>
        <button type="button" className="lp-glass" onClick={() => pindah(hal + 1)} disabled={hal >= totalHal - 1}
          aria-label="Halaman berikutnya">Next ›</button>
      </nav>
    </div>
  );
}
