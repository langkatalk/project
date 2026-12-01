'use client';

import { useEffect, useState } from 'react';
import { getSupabase } from '../../lib/supabase';
import '../styles/lpse-kartu.css';

const PER_HALAMAN = 16;

function Baris({ label, kecil, children }) {
  return (
    <div className="lk-baris">
      <span className="lk-label">{label}</span>
      <span className={kecil ? 'lk-nilai-kecil' : 'lk-nilai'}>{children}</span>
    </div>
  );
}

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

      <div className="lk-grid">
        {data.map((r) => {
          const k = r.kartu || {};
          const sudahKontrak = Boolean(k.pemenang);
          return (
            <article key={r.kode} className="lk-kartu">
              <div className="lk-atas">
                <span className="lk-label">Nama tender</span>
                <h3 className="lk-judul">{k.judul || r.nama_tampil}</h3>
              </div>

              <div className="lk-isi">
                <Baris label="Sumber dana" kecil>{k.sumber_dana}</Baris>
                <Baris label="Tanggal pembuatan" kecil>{k.tanggal}</Baris>
                <Baris label="Satuan kerja" kecil>{k.satuan_kerja}</Baris>
                <Baris label="Metode pengadaan" kecil>{k.metode}</Baris>
                <Baris label="Tahun anggaran" kecil>{k.tahun_anggaran}</Baris>
                <Baris label="Lokasi pekerjaan" kecil>{k.lokasi}</Baris>
              </div>

              <div className="lk-pagu">
                <span className="lk-label">Nilai pagu</span>
                <span className="lk-harga">{k.pagu || '-'}</span>
              </div>

              <div className="lk-isi">
                <Baris label="Pemenang">
                  {sudahKontrak ? k.pemenang : <span className="lk-status">On Proses</span>}
                </Baris>
                <Baris label="Harga terkoreksi">
                  {sudahKontrak ? k.harga : <span className="lk-status">On Proses</span>}
                </Baris>
                {sudahKontrak && <Baris label="Alamat" kecil>{k.alamat}</Baris>}
              </div>
            </article>
          );
        })}
      </div>

      <nav className="lk-pagi" aria-label="Halaman kartu">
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
