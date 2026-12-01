'use client';

import '../styles/overview.css';
import { useEffect, useMemo, useState } from 'react';
import { getSupabase } from '../../lib/supabase';

const MODE = [
  { id: 'harian', nama: 'Harian', n: 30 },
  { id: 'mingguan', nama: 'Mingguan', n: 12 },
  { id: 'bulanan', nama: 'Bulanan', n: 12 },
  { id: 'tahunan', nama: 'Tahunan', n: 5 },
];

const METRIK = [
  { id: 'kunjungan', nama: 'Kunjungan' },
  { id: 'unik', nama: 'Pengunjung unik' },
  { id: 'baca_artikel', nama: 'Baca artikel' },
  { id: 'klik', nama: 'Semua klik' },
];

const NAMA_BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

function tanggalJkt(d) {
  return d.toLocaleDateString('sv-SE', { timeZone: 'Asia/Jakarta' }); // YYYY-MM-DD
}
function utcDari(ymd) {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}
function geserHari(ymd, n) {
  const d = utcDari(ymd);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
function awalMinggu(ymd) {
  const hari = (utcDari(ymd).getUTCDay() + 6) % 7; // Senin = 0
  return geserHari(ymd, -hari);
}
function kunciBucket(ymd, mode) {
  if (mode === 'harian') return ymd;
  if (mode === 'mingguan') return awalMinggu(ymd);
  if (mode === 'bulanan') return ymd.slice(0, 7);
  return ymd.slice(0, 4);
}
function daftarBucket(mode, hariIni) {
  const n = MODE.find((m) => m.id === mode).n;
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    if (mode === 'harian') out.push(geserHari(hariIni, -i));
    else if (mode === 'mingguan') out.push(geserHari(awalMinggu(hariIni), -7 * i));
    else if (mode === 'bulanan') {
      const [y, m] = hariIni.slice(0, 7).split('-').map(Number);
      out.push(new Date(Date.UTC(y, m - 1 - i, 1)).toISOString().slice(0, 7));
    } else out.push(String(Number(hariIni.slice(0, 4)) - i));
  }
  return out;
}
function awalRentang(mode, hariIni) {
  const b = daftarBucket(mode, hariIni)[0];
  if (mode === 'harian' || mode === 'mingguan') return b + 'T00:00:00+07:00';
  if (mode === 'bulanan') return b + '-01T00:00:00+07:00';
  return b + '-01-01T00:00:00+07:00';
}
function labelBucket(b, mode) {
  if (mode === 'harian') { const [, m, d] = b.split('-'); return d + ' ' + NAMA_BULAN[Number(m) - 1]; }
  if (mode === 'mingguan') { const [, m, d] = b.split('-'); return d + ' ' + NAMA_BULAN[Number(m) - 1]; }
  if (mode === 'bulanan') { const [y, m] = b.split('-'); return NAMA_BULAN[Number(m) - 1] + ' ' + y.slice(2); }
  return b;
}

export default function StatistikOverview() {
  const [mode, setMode] = useState('harian');
  const [metrik, setMetrik] = useState('kunjungan');
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    let batal = false;
    (async () => {
      setData(null);
      const sb = getSupabase();
      if (!sb) { setErr('Koneksi belum siap.'); return; }
      const hariIni = tanggalJkt(new Date());
      const r = await sb.from('kejadian')
        .select('waktu,jenis,perangkat')
        .gte('waktu', awalRentang(mode, hariIni))
        .order('waktu', { ascending: false })
        .limit(50000);
      if (batal) return;
      if (r.error) { setErr('Statistik belum bisa dimuat: ' + r.error.message); return; }
      setErr('');
      setData(r.data || []);
    })();
    return () => { batal = true; };
  }, [mode]);

  const hariIni = tanggalJkt(new Date());
  const buckets = useMemo(() => daftarBucket(mode, hariIni), [mode, hariIni]);

  const { per, total } = useMemo(() => {
    const per = {};
    buckets.forEach((b) => { per[b] = { kunjungan: 0, unik: new Set(), baca_artikel: 0, klik: 0 }; });
    const total = { kunjungan: 0, unik: new Set(), baca: 0, breaking: 0, iklan: 0, feed: 0, pin: 0 };

    (data || []).forEach((e) => {
      const b = kunciBucket(tanggalJkt(new Date(e.waktu)), mode);
      if (!per[b]) return;
      if (e.jenis === 'kunjungan') {
        per[b].kunjungan++; total.kunjungan++;
        if (e.perangkat) { per[b].unik.add(e.perangkat); total.unik.add(e.perangkat); }
      } else if (e.jenis === 'baca_artikel') {
        per[b].baca_artikel++; total.baca++;
      } else {
        per[b].klik++;
        if (e.jenis === 'klik_breaking') total.breaking++;
        if (e.jenis === 'klik_iklan') total.iklan++;
        if (e.jenis === 'klik_kartu_feed') total.feed++;
        if (e.jenis === 'klik_pin' || e.jenis === 'klik_tujuan_pin') total.pin++;
      }
    });
    return { per, total };
  }, [data, mode, buckets]);

  const nilai = (b) => (metrik === 'unik' ? per[b].unik.size : per[b][metrik]);
  const maks = Math.max(1, ...buckets.map((b) => nilai(b)));
  const W = 640, H = 220, BAWAH = 26;
  const lebar = W / buckets.length;
  const langkah = mode === 'harian' ? 5 : mode === 'mingguan' ? 2 : 1;

  const kartu = [
    { nama: 'Kunjungan', nilai: total.kunjungan },
    { nama: 'Pengunjung unik', nilai: total.unik.size },
    { nama: 'Baca artikel', nilai: total.baca },
    { nama: 'Klik breaking', nilai: total.breaking },
    { nama: 'Klik iklan', nilai: total.iklan },
    { nama: 'Klik kartu feed', nilai: total.feed },
    { nama: 'Klik kartu PIN', nilai: total.pin },
  ];

  return (
    <section className="ov">
      <header className="ov-head">
        <h2>Overview</h2>
        <p>Statistik situs dan kebiasaan pembaca. Pengguna yang sedang login tidak dihitung.</p>
      </header>

      <div className="ov-pills" role="tablist">
        {MODE.map((m) => (
          <button key={m.id} type="button" className={'ov-pill' + (mode === m.id ? ' on' : '')} onClick={() => setMode(m.id)}>
            {m.nama}
          </button>
        ))}
      </div>

      <div className="ov-kartu-grid">
        {kartu.map((k) => (
          <div key={k.nama} className="ov-kartu">
            <span className="ov-label">{k.nama}</span>
            <span className="ov-angka">{k.nilai.toLocaleString('id-ID')}</span>
          </div>
        ))}
      </div>

      <div className="ov-grafik">
        <div className="ov-grafik-atas">
          <b>{METRIK.find((x) => x.id === metrik).nama}</b>
          <select value={metrik} onChange={(e) => setMetrik(e.target.value)} aria-label="Pilih data grafik">
            {METRIK.map((m) => <option key={m.id} value={m.id}>{m.nama}</option>)}
          </select>
        </div>

        {err && <p className="ov-err">{err}</p>}
        {!data && !err && <p className="ov-muat">Memuat grafik…</p>}

        {data && (
          <svg viewBox={`0 0 ${W} ${H}`} className="ov-svg" role="img" aria-label="Grafik statistik">
            <defs>
              <linearGradient id="ovGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#5A2FCF" />
                <stop offset="100%" stopColor="#2D5CF0" />
              </linearGradient>
            </defs>
            {buckets.map((b, i) => {
              const v = nilai(b);
              const h = (v / maks) * (H - BAWAH - 10);
              const x = i * lebar + lebar * 0.18;
              const w = lebar * 0.64;
              return (
                <g key={b}>
                  <rect x={x} y={H - BAWAH - h} width={w} height={Math.max(h, v > 0 ? 3 : 0)} rx="6" fill="url(#ovGrad)">
                    <title>{labelBucket(b, mode)}: {v}</title>
                  </rect>
                  {i % langkah === 0 && (
                    <text x={i * lebar + lebar / 2} y={H - 6} textAnchor="middle" className="ov-sumbu" fontSize="10">
                      {labelBucket(b, mode)}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        )}
      </div>
    </section>
  );
}
