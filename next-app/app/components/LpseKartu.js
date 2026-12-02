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

function labelStatus(k) {
  if (k.status_lelang === 'gagal') return { teks: 'Tender gagal', kelas: 'gagal' };
  if (k.pemenang) return { teks: 'Pemenang ditetapkan', kelas: 'selesai' };
  return { teks: 'Sedang berjalan', kelas: 'proses' };
}

export default function LpseKartu({ jenis }) {
  const [ukuran, setUkuran] = useState(BARIS_PER_HALAMAN * 4);
  const [hal, setHal] = useState(0);
  const [data, setData] = useState(null);
  const [total, setTotal] = useState(0);
  const [err, setErr] = useState('');
  const [terpilih, setTerpilih] = useState(null);
  const [isDirektur, setIsDirektur] = useState(false);
  const [hapus, setHapus] = useState(null);
  const [proses, setProses] = useState(false);
  const [pesanHapus, setPesanHapus] = useState('');

  // Cek apakah yang login adalah Direktur (hanya Direktur yang melihat tombol hapus)
  useEffect(() => {
    const sb = getSupabase();
    if (!sb) return;
    (async () => {
      const s = await sb.auth.getSession();
      const uid = s.data && s.data.session && s.data.session.user ? s.data.session.user.id : null;
      if (!uid) return;
      const p = await sb.from('profiles').select('role,is_active').eq('id', uid).maybeSingle();
      if (p.data && p.data.is_active && p.data.role === 'direktur') setIsDirektur(true);
    })();
  }, []);

  useEffect(() => {
    const atur = () => setUkuran(BARIS_PER_HALAMAN * kolomUntukLebar(window.innerWidth));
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

  async function hapusPaket() {
    if (!hapus) return;
    const sb = getSupabase();
    setProses(true);
    setPesanHapus('');
    const r = await sb.from('lpse_paket').delete().eq('kode', hapus.kode);
    setProses(false);
    if (r.error) { setPesanHapus('Gagal menghapus: ' + r.error.message); return; }
    setData((d) => (d || []).filter((x) => x.kode !== hapus.kode));
    setTotal((t) => Math.max(0, t - 1));
    setHapus(null);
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
          const st = labelStatus(k);
          return (
            <div key={r.kode} className="lk-kartu-wrap">
              <button type="button" className="lk-kartu" onClick={() => setTerpilih(r)}>
                <span className="lk-kartu-judul">{k.judul || r.nama_tampil}</span>
                <span className="lk-kartu-pagu">{singkatRupiah(k.pagu)}</span>
                <span className="lk-kartu-meta">{k.tanggal || '-'}</span>
                <span className={'lk-status ' + st.kelas}>{st.teks}</span>
                {st.kelas === 'selesai' && (
                  <span className="lk-kartu-pemenang">
                    <b>{k.pemenang}</b>
                    {k.alamat && <small>{k.alamat}</small>}
                  </span>
                )}
              </button>
              {isDirektur && (
                <button type="button" className="lk-hapus" aria-label="Hapus paket" title="Hapus paket"
                  onClick={() => { setPesanHapus(''); setHapus(r); }}>
                  ✕
                </button>
              )}
            </div>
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

      {hapus && createPortal(
        <div className="bi-latar" role="dialog" aria-modal="true" aria-label="Konfirmasi hapus"
          onClick={(e) => { if (e.target === e.currentTarget && !proses) setHapus(null); }}>
          <div className="bi-kaca bi-kecil">
            <div className="bi-atas">
              <h2>Hapus paket?</h2>
            </div>
            <p style={{ fontSize: 14, color: '#161133', margin: '0 0 8px' }}>
              {hapus.kartu && hapus.kartu.judul ? hapus.kartu.judul : hapus.nama_tampil}
            </p>
            <p style={{ fontSize: 13, color: '#b91c1c', margin: '0 0 14px' }}>
              Paket ini akan dihapus permanen dari database. Tindakan ini tidak bisa dibatalkan.
            </p>
            {pesanHapus && <p className="ov-err">{pesanHapus}</p>}
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button type="button" className="ov-pill" disabled={proses} onClick={() => setHapus(null)}>Batal</button>
              <button type="button" className="ov-pill" disabled={proses} onClick={hapusPaket}
                style={{ background: '#dc2626', color: '#fff', borderColor: '#dc2626' }}>
                {proses ? 'Menghapus…' : 'Ya, hapus'}
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}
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
    ['Status', k.status_lelang === 'gagal' ? 'Tender gagal' : (k.pemenang ? 'Pemenang ditetapkan' : 'Sedang berjalan')],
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
