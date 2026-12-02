'use client';

import '../styles/overview.css';
import { useEffect, useMemo, useState } from 'react';
import { getSupabase } from '../../lib/supabase';
import PanelInteraksi from './PanelInteraksi';
import DetailKartu from './DetailKartu';

const MODE = [
  { id: 'hari', nama: 'Hari ini', n: 24 },
  { id: 'harian', nama: 'Harian', n: 30 },
  { id: 'mingguan', nama: 'Mingguan', n: 12 },
  { id: 'bulanan', nama: 'Bulanan', n: 12 },
  { id: 'tahunan', nama: 'Tahunan', n: 5 },
];

const KETERANGAN_MODE = {
  hari: 'hari ini',
  harian: '30 hari terakhir',
  mingguan: '12 minggu terakhir',
  bulanan: '12 bulan terakhir',
  tahunan: '5 tahun terakhir',
};

const METRIK = [
  { id: 'kunjungan', nama: 'Kunjungan' },
  { id: 'unik', nama: 'Pengunjung unik' },
  { id: 'baca_artikel', nama: 'Baca artikel' },
  { id: 'suka', nama: 'Suka' },
  { id: 'komentar', nama: 'Komentar' },
  { id: 'bagi', nama: 'Bagikan' },
  { id: 'klik', nama: 'Semua klik' },
];

const NAMA_BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const JEDA_LIVE_MS = 3000;

function tanggalJkt(d) {
  return d.toLocaleDateString('sv-SE', { timeZone: 'Asia/Jakarta' });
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
  const hari = (utcDari(ymd).getUTCDay() + 6) % 7;
  return geserHari(ymd, -hari);
}
function jamJkt(iso) {
  return new Date(iso).toLocaleTimeString('en-GB', { timeZone: 'Asia/Jakarta', hour: '2-digit', hour12: false }).slice(0, 2);
}

// Awal periode. geser 0 = periode sekarang, -1 = periode sebelumnya (panjangnya sama)
function awalPeriode(mode, hariIni, geser) {
  if (mode === 'hari') return geserHari(hariIni, geser) + 'T00:00:00+07:00';
  if (mode === 'harian') return geserHari(hariIni, -29 + 30 * geser) + 'T00:00:00+07:00';
  if (mode === 'mingguan') return geserHari(awalMinggu(hariIni), -77 + 84 * geser) + 'T00:00:00+07:00';
  if (mode === 'bulanan') {
    const [y, m] = hariIni.slice(0, 7).split('-').map(Number);
    const d = new Date(Date.UTC(y, m - 1 - 11 + 12 * geser, 1));
    return d.toISOString().slice(0, 10) + 'T00:00:00+07:00';
  }
  const tahun = Number(hariIni.slice(0, 4)) - 4 + 5 * geser;
  return tahun + '-01-01T00:00:00+07:00';
}
function awalRentang(mode, hariIni) {
  return awalPeriode(mode, hariIni, 0);
}

function kunciBucket(e, mode) {
  if (mode === 'hari') return jamJkt(e.waktu);
  const ymd = tanggalJkt(new Date(e.waktu));
  if (mode === 'harian') return ymd;
  if (mode === 'mingguan') return awalMinggu(ymd);
  if (mode === 'bulanan') return ymd.slice(0, 7);
  return ymd.slice(0, 4);
}
function daftarBucket(mode, hariIni) {
  const n = MODE.find((m) => m.id === mode).n;
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    if (mode === 'hari') out.push(String(23 - i).padStart(2, '0'));
    else if (mode === 'harian') out.push(geserHari(hariIni, -i));
    else if (mode === 'mingguan') out.push(geserHari(awalMinggu(hariIni), -7 * i));
    else if (mode === 'bulanan') {
      const [y, m] = hariIni.slice(0, 7).split('-').map(Number);
      out.push(new Date(Date.UTC(y, m - 1 - i, 1)).toISOString().slice(0, 7));
    } else out.push(String(Number(hariIni.slice(0, 4)) - i));
  }
  return out;
}
function labelBucket(b, mode) {
  if (mode === 'hari') return b + ':00';
  if (mode === 'harian' || mode === 'mingguan') { const [, m, d] = b.split('-'); return d + ' ' + NAMA_BULAN[Number(m) - 1]; }
  if (mode === 'bulanan') { const [y, m] = b.split('-'); return NAMA_BULAN[Number(m) - 1] + ' ' + y.slice(2); }
  return b;
}
function tandaData(arr) {
  if (!arr) return '';
  return arr.length + '|' + (arr[0] ? arr[0].waktu : '') + '|' + (arr[arr.length - 1] ? arr[arr.length - 1].waktu : '');
}
function kosong() {
  return { kunjungan: 0, unik: new Set(), baca: 0, suka: 0, komentar: 0, bagi: 0, breaking: 0, iklan: 0, feed: 0, pin: 0 };
}
function tambah(o, e) {
  if (e.jenis === 'kunjungan') { o.kunjungan++; if (e.perangkat) o.unik.add(e.perangkat); }
  else if (e.jenis === 'baca_artikel') o.baca++;
  else if (e.jenis === 'suka') o.suka++;
  else if (e.jenis === 'komentar') o.komentar++;
  else if (e.jenis === 'bagi') o.bagi++;
  else if (e.jenis === 'klik_breaking') o.breaking++;
  else if (e.jenis === 'klik_iklan') o.iklan++;
  else if (e.jenis === 'klik_kartu_feed') o.feed++;
  else if (e.jenis === 'klik_pin' || e.jenis === 'klik_tujuan_pin') o.pin++;
}
function perubahan(sekarang, sebelumnya) {
  if (sebelumnya === 0) return sekarang > 0 ? 'baru' : '';
  const p = Math.round(((sekarang - sebelumnya) / sebelumnya) * 100);
  return (p > 0 ? '+' : '') + p + '%';
}
function namaSumber(s) {
  if (s === 'langsung') return 'Langsung (ketik alamat)';
  if (s === 'internal') return 'Dari dalam situs';
  return s;
}
function namaPerangkat(p) {
  return { hp: 'HP', desktop: 'Desktop', tablet: 'Tablet' }[p] || p;
}

export default function StatistikOverview() {
  const [mode, setMode] = useState('harian');
  const [metrik, setMetrik] = useState('kunjungan');
  const [ev, setEv] = useState(null);
  const [err, setErr] = useState('');
  const [detail, setDetail] = useState(null);

  useEffect(() => {
    const sb = getSupabase();
    if (!sb) { setErr('Koneksi belum siap.'); return; }
    let batal = false;
    const hariIniEfek = tanggalJkt(new Date());
    const dariSebelum = awalPeriode(mode, hariIniEfek, -1);
    setEv(null);

    async function muat() {
      const [k, l, c] = await Promise.all([
        sb.from('kejadian').select('waktu,jenis,perangkat,target,sumber,jenis_perangkat')
          .gte('waktu', dariSebelum).order('waktu', { ascending: false }).limit(50000),
        sb.from('likes').select('created_at').gte('created_at', dariSebelum).limit(50000),
        sb.from('comments').select('created_at').gte('created_at', dariSebelum).limit(50000),
      ]);
      if (batal) return;
      const gagal = k.error || l.error || c.error;
      if (gagal) { setErr('Statistik belum bisa dimuat: ' + gagal.message); return; }
      setErr('');
      const baru = [
        ...(k.data || []),
        ...(l.data || []).map((x) => ({ waktu: x.created_at, jenis: 'suka' })),
        ...(c.data || []).map((x) => ({ waktu: x.created_at, jenis: 'komentar' })),
      ];
      setEv((lama) => (lama && tandaData(lama) === tandaData(baru) ? lama : baru));
    }

    muat();
    const timer = setInterval(muat, JEDA_LIVE_MS);
    return () => { batal = true; clearInterval(timer); };
  }, [mode]);

  const hariIni = tanggalJkt(new Date());
  const buckets = useMemo(() => daftarBucket(mode, hariIni), [mode, hariIni]);
  const batasSekarang = useMemo(() => new Date(awalPeriode(mode, hariIni, 0)), [mode, hariIni]);

  const hasil = useMemo(() => {
    const per = {};
    buckets.forEach((b) => {
      per[b] = { kunjungan: 0, unik: new Set(), baca_artikel: 0, suka: 0, komentar: 0, bagi: 0, klik: 0 };
    });
    const kini = kosong();
    const lalu = kosong();
    const halaman = {};
    const sumber = {};
    const perangkat = {};

    (ev || []).forEach((e) => {
      if (new Date(e.waktu) < batasSekarang) { tambah(lalu, e); return; }
      tambah(kini, e);

      const b = kunciBucket(e, mode);
      if (per[b]) {
        if (e.jenis === 'kunjungan') {
          per[b].kunjungan++;
          if (e.perangkat) per[b].unik.add(e.perangkat);
        } else if (e.jenis === 'baca_artikel') per[b].baca_artikel++;
        else if (e.jenis === 'suka') per[b].suka++;
        else if (e.jenis === 'komentar') per[b].komentar++;
        else if (e.jenis === 'bagi') per[b].bagi++;
        else if (e.jenis && e.jenis.startsWith('klik')) per[b].klik++;
      }

      if (e.jenis === 'kunjungan') {
        if (e.target) halaman[e.target] = (halaman[e.target] || 0) + 1;
        if (e.sumber) sumber[e.sumber] = (sumber[e.sumber] || 0) + 1;
        if (e.jenis_perangkat) perangkat[e.jenis_perangkat] = (perangkat[e.jenis_perangkat] || 0) + 1;
      }
    });

    const urut = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]);
    return {
      per, kini, lalu,
      halaman: urut(halaman).slice(0, 8),
      sumber: urut(sumber),
      perangkat: urut(perangkat),
    };
  }, [ev, mode, buckets, batasSekarang]);

  const { per, kini, lalu, halaman, sumber, perangkat } = hasil;
  const nilai = (b) => (metrik === 'unik' ? per[b].unik.size : per[b][metrik]);
  const maks = Math.max(1, ...buckets.map((b) => nilai(b)));
  const W = 640, H = 220, BAWAH = 26;
  const lebar = W / buckets.length;
  const langkah = mode === 'hari' ? 3 : mode === 'harian' ? 5 : mode === 'mingguan' ? 2 : 1;

  const kartu = [
    { kind: 'kunjungan', nama: 'Kunjungan', nilai: kini.kunjungan, lalu: lalu.kunjungan, ket: 'Jumlah kali halaman dibuka' },
    { kind: 'unik', nama: 'Pengunjung unik', nilai: kini.unik.size, lalu: lalu.unik.size, ket: 'Perangkat berbeda yang membuka situs' },
    { kind: 'baca_artikel', nama: 'Baca artikel', nilai: kini.baca, lalu: lalu.baca, ket: 'Artikel yang dibuka sampai halaman baca' },
    { kind: 'suka', nama: 'Suka', nilai: kini.suka, lalu: lalu.suka, ket: 'Tombol suka yang ditekan' },
    { kind: 'komentar', nama: 'Komentar', nilai: kini.komentar, lalu: lalu.komentar, ket: 'Komentar yang masuk' },
    { kind: 'bagi', nama: 'Bagikan', nilai: kini.bagi, lalu: lalu.bagi, ket: 'Tombol bagikan yang ditekan' },
    { kind: 'klik_breaking', nama: 'Klik breaking', nilai: kini.breaking, lalu: lalu.breaking, ket: 'Klik pada breaking news' },
    { kind: 'klik_iklan', nama: 'Klik iklan', nilai: kini.iklan, lalu: lalu.iklan, ket: 'Klik pada iklan' },
    { kind: 'klik_kartu_feed', nama: 'Klik kartu feed', nilai: kini.feed, lalu: lalu.feed, ket: 'Klik kartu berita di beranda' },
    { kind: 'klik_pin', nama: 'Klik kartu PIN', nilai: kini.pin, lalu: lalu.pin, ket: 'Klik kartu PIN (cuaca, pembangunan, dll.)' },
  ];

  return (
    <section className="ov">
      <header className="ov-head">
        <h2>Overview <span style={{ fontSize: 12, fontWeight: 700, color: '#16a34a', marginLeft: 8 }}>● Live</span></h2>
        <p>Statistik situs dan kebiasaan pembaca. Pengguna yang sedang login tidak dihitung. Klik kartu untuk melihat rinciannya.</p>
      </header>

      <div className="ov-pills" role="tablist">
        {MODE.map((m) => (
          <button key={m.id} type="button" className={'ov-pill' + (mode === m.id ? ' on' : '')} onClick={() => setMode(m.id)}>
            {m.nama}
          </button>
        ))}
      </div>

      <div className="ov-kartu-grid">
        {kartu.map((k) => {
          const ubah = perubahan(k.nilai, k.lalu);
          return (
            <button key={k.kind} type="button" className="ov-kartu ov-kartu-klik" onClick={() => setDetail(k.kind)} title={k.ket}>
              <span className="ov-label">{k.nama}</span>
              <span className="ov-angka">{k.nilai.toLocaleString('id-ID')}</span>
              <span style={{ fontSize: 11, color: '#6b6890', display: 'block', marginTop: 4 }}>{k.ket}</span>
              {ubah && (
                <span style={{ fontSize: 12, fontWeight: 700, display: 'block', marginTop: 2,
                  color: ubah.startsWith('-') ? '#b91c1c' : '#15803d' }}>
                  {ubah === 'baru' ? 'Baru dibanding periode sebelumnya' : ubah + ' dibanding periode sebelumnya'}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="ov-grafik">
        <div className="ov-grafik-atas">
          <b>{METRIK.find((x) => x.id === metrik).nama} ({KETERANGAN_MODE[mode]})</b>
          <select value={metrik} onChange={(e) => setMetrik(e.target.value)} aria-label="Pilih data grafik">
            {METRIK.map((m) => <option key={m.id} value={m.id}>{m.nama}</option>)}
          </select>
        </div>

        {err && <p className="ov-err">{err}</p>}
        {!ev && !err && <p className="ov-muat">Memuat grafik…</p>}

        {ev && (
          <svg viewBox={`0 0 ${W} ${H}`} className="ov-svg" role="img" aria-label="Grafik statistik">
            <defs>
              <linearGradient id="ovGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#5A2FCF" />
                <stop offset="100%" stopColor="#2D5CF0" />
              </linearGradient>
            </defs>
            {buckets.map((b, i) => {
              const v = nilai(b);
              const h = (v / maks) * (H - BAWAH - 22);
              const x = i * lebar + lebar * 0.18;
              const w = lebar * 0.64;
              return (
                <g key={b}>
                  <rect x={x} y={H - BAWAH - h} width={w} height={Math.max(h, v > 0 ? 3 : 0)} rx="6" fill="url(#ovGrad)">
                    <title>{labelBucket(b, mode)}: {v}</title>
                  </rect>
                  {v > 0 && (
                    <text x={x + w / 2} y={H - BAWAH - h - 6} textAnchor="middle" fontSize="11" fontWeight="700" fill="#161133">{v}</text>
                  )}
                  {(i % langkah === 0 || i === buckets.length - 1) && (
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

      <div className="ov-grafik">
        <div className="ov-grafik-atas"><b>Halaman paling dibuka</b></div>
        {halaman.length === 0 && <p className="ov-muat">Belum ada kunjungan pada periode ini.</p>}
        {halaman.map(([h, n], i) => (
          <div key={h} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '10px 0', borderBottom: '1px solid #EEEAFB' }}>
            <span style={{ fontSize: 14, color: '#161133', wordBreak: 'break-all' }}>{i + 1}. {h}</span>
            <b style={{ color: '#5A2FCF', whiteSpace: 'nowrap' }}>{n}</b>
          </div>
        ))}
      </div>

      <div className="ov-grafik">
        <div className="ov-grafik-atas"><b>Sumber pengunjung</b></div>
        {sumber.length === 0 && <p className="ov-muat">Belum ada data sumber. Data mulai tercatat sejak pencatatan sumber aktif.</p>}
        {sumber.map(([s, n]) => (
          <div key={s} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '10px 0', borderBottom: '1px solid #EEEAFB' }}>
            <span style={{ fontSize: 14, color: '#161133' }}>{namaSumber(s)}</span>
            <b style={{ color: '#5A2FCF', whiteSpace: 'nowrap' }}>{n}</b>
          </div>
        ))}
      </div>

      <div className="ov-grafik">
        <div className="ov-grafik-atas"><b>Jenis perangkat</b></div>
        {perangkat.length === 0 && <p className="ov-muat">Belum ada data perangkat. Data mulai tercatat sejak pencatatan perangkat aktif.</p>}
        {perangkat.map(([p, n]) => (
          <div key={p} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '10px 0', borderBottom: '1px solid #EEEAFB' }}>
            <span style={{ fontSize: 14, color: '#161133' }}>{namaPerangkat(p)}</span>
            <b style={{ color: '#5A2FCF', whiteSpace: 'nowrap' }}>{n}</b>
          </div>
        ))}
      </div>

      <PanelInteraksi mode={mode} dari={awalRentang(mode, hariIni)} />

      {detail && <DetailKartu kind={detail} mode={mode} dari={awalRentang(mode, hariIni)} onTutup={() => setDetail(null)} />}
    </section>
  );
}
