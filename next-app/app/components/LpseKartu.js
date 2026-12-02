'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { getSupabase } from '../../lib/supabase';
import '../styles/lpse-tabel.css';
import '../styles/lpse-grid.css';

const BARIS_PER_HALAMAN = 5;

function kolomUntukLebar(w) {
  if (w >= 1024) return 4;
  if (w >= 640) return 3;
  return 2;
}

function singkatRupiah(t) {
  if (!t) return '-';
  const angka = Number(String(t).replace(/[^0-9]/g, '').slice(0, -2));
  if (!angka) return t;
  if (angka >= 1e9) return 'Rp ' + (angka / 1e9).toLocaleString('id-ID', { maximumFractionDigits: 2 }) + ' miliar';
  if (angka >= 1e6) return 'Rp ' + (angka / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' juta';
  return 'Rp ' + angka.toLocaleString('id-ID');
}

export default function LpseKartu({ jenis }) {
  const [ukuran, setUkuran] = useState(BARIS_PER_HALAMAN * 4);
  const [hal, setHal] = useState(0);
  const [data, setData] = useState(null);
  const [total, setTotal] = useState(0);
  const [err, setErr] = useState('');
  const [terpilih, setTerpilih] = useState(null);

  // Jumlah kartu per halaman = 5 baris x jumlah kolom sesuai lebar layar
  useEffect(() => {
    const atur = () => {
      setUkuran(BARIS_PER_HALAMAN * kolomUntukLebar(window.innerWidth));
    };
    atur();
    window.addEventListener('resize', atur);
    return () => window.removeEventListener('resize', atur);
  }, []);

  useEffect(() => { setHal(0); }, [ukuran]);

  const totalHal = Math.max(1, Math.ceil(total / ukuran));

  useEffect(() => {
    let batal = false;
    (async () => {
      const sb = getSupabase();
      if (!sb) { setErr('Koneksi ke database belum siap.'); return; }
      const dari = hal * ukuran;
      const r = await sb.from('lpse_paket')
        .select('kode, jenis, nama_tampil, tahap, kartu', { count: 'exact' })
        .eq('jenis', jenis)
        .order('tanggal_paket', { ascending: false, nullsFirst: false })
        .range(dari, dari + ukuran - 1);
      if (batal) return;
      if (r.error) { setErr('Data belum bisa dimuat. Coba lagi sebentar lagi.'); return; }
      setErr('');
      setData(r.data || []);
      setTotal(r.count || 0);
    })();
    return () => { batal = true; };
  }, [jenis, hal, ukuran]);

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
          const selesai = Boolean(k.pemenang);
          return (
            <button key={r.kode} type="button" className="lk-kartu" onClick={() => setTerpilih(r)}>
              <span className="lk-kartu-judul">{k.judul || r.nama_tampil}</span>
              <span className="lk-kartu-pagu">{singkatRupiah(k.pagu)}</span>
              <span className="lk-kartu-meta">{k.tanggal || '-'}</span>
              <span className={'lk-status ' + (selesai ? 'selesai' : 'proses')}>
                {selesai ? 'Pemenang ditetapkan' : 'Sedang berjalan'}
              </span>
              {selesai && (
                <span className="lk-kartu-pemenang">
                  <b>{k.pemenang}</b>
                  {k.alamat && <small>{k.alamat}</small>}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {totalHal > 1 && (
        <nav className="lk-pagi" aria-label="Halaman paket">
          <button type="button" className="lk-tombol" onClick={() => pindah(hal - 1)} disabled={hal === 0}>
            ‹ Sebelumnya
          </button>
          <span className="lk-info">Halaman {hal + 1} dari {totalHal}</span>
          <button type="button" className="lk-tombol" onClick={() => pindah(hal + 1)} disabled={hal >= totalHal - 1}>
            Next ›
          </button>
        </nav>
      )}

      {terpilih && createPortal(<DetailPaket r={terpilih} onTutup={() => setTerpilih(null)} />, document.body)}
    </div>
  );
}

function DetailPaket({ r, onTutup }) {
  const k = r.kartu || {};

  useEffect(() => {
    const esc = (e) => { if (e.key === 'Escape') onTutup(); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onTutup]);

  const baris = [
    ['Kode paket', r.kode],
    ['Satuan kerja', k.satuan_kerja],
    ['Lokasi', k.lokasi],
    ['Metode', k.metode],
    ['Sumber dana', k.sumber_dana],
    ['Tanggal', k.tanggal],
    ['Pagu', k.pagu],
    ['HPS', k.hps],
    ['Pemenang', k.pemenang || 'Belum ditetapkan'],
    ['Alamat pemenang', k.alamat || '-'],
    ['Harga terkoreksi', k.harga || 'Belum ada'],
    ['Tahap', r.tahap],
  ];

  const linkLpse = r.jenis === 'nontender'
    ? 'https://spse.inaproc.id/langkatkab/nontender'
    : 'https://spse.inaproc.id/langkatkab/lelang/' + r.kode + '/pengumumanlelang';

  return (
    <div className="lk-overlay" onClick={onTutup} role="presentation">
      <div className="lk-modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="lk-modal-atas">
          <h3 className="lk-modal-judul">{k.judul || r.nama_tampil}</h3>
          <button type="button" className="lk-tutup" onClick={onTutup} aria-label="Tutup">×</button>
        </div>

        {baris.map(([label, nilai]) => (
          <div key={label} className="lk-detail-baris">
            <span>{label}</span>
            <span>{nilai || '-'}</span>
          </div>
        ))}

        <a className="lk-lihat-lpse" href={linkLpse} target="_blank" rel="noopener">
          Lihat di LPSE Kabupaten Langkat ↗
        </a>
        <p className="lk-sumber">
          Sumber: LPSE Kabupaten Langkat (spse.inaproc.id/langkatkab). Data disalin apa adanya dari sumber tersebut.
        </p>
      </div>
    </div>
  );
}
