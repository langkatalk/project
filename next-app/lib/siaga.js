// lib/siaga.js
// Pantau Cuaca Langkat: prakiraan per kecamatan (BMKG) dan peringatan dini.
// Dijalankan di server. Hasil disimpan sementara supaya BMKG tidak dihubungi setiap pengunjung.

const RSS_URL = 'https://cuaca.bmkg.go.id/data/public/cap/feed/id/rss.xml';
const PRAKIRAAN_URL = 'https://api.bmkg.go.id/publik/prakiraan-cuaca?adm4=';
const MENIT = 60 * 1000;

const KECAMATAN = [
  { nama: 'Bahorok', kode: '12.05.01.1001', alias: ['BAHOROK'] },
  { nama: 'Salapian', kode: '12.05.02.1007', alias: ['SALAPIAN'] },
  { nama: 'Kuala', kode: '12.05.03.1001', alias: ['KUALA'] },
  { nama: 'Sei Bingai', kode: '12.05.04.1005', alias: ['SEI BINGAI'] },
  { nama: 'Binjai', kode: '12.05.05.1001', alias: ['BINJAI'] },
  { nama: 'Selesai', kode: '12.05.06.1001', alias: ['SELESAI'] },
  { nama: 'Stabat', kode: '12.05.07.1010', alias: ['STABAT'] },
  { nama: 'Wampu', kode: '12.05.08.1001', alias: ['WAMPU'] },
  { nama: 'Secanggang', kode: '12.05.09.1004', alias: ['SECANGGANG'] },
  { nama: 'Hinai', kode: '12.05.10.1008', alias: ['HINAI'] },
  { nama: 'Tanjung Pura', kode: '12.05.11.1005', alias: ['TANJUNG PURA'] },
  { nama: 'Padang Tualang', kode: '12.05.12.1006', alias: ['PADANG TUALANG'] },
  { nama: 'Gebang', kode: '12.05.13.1001', alias: ['GEBANG'] },
  { nama: 'Babalan', kode: '12.05.14.1001', alias: ['BABALAN'] },
  { nama: 'Pangkalan Susu', kode: '12.05.15.1009', alias: ['PANGKALAN SUSU'] },
  { nama: 'Besitang', kode: '12.05.16.1009', alias: ['BESITANG'] },
  { nama: 'Sei Lepan', kode: '12.05.17.1002', alias: ['SEI LEPAN'] },
  { nama: 'Berandan Barat', kode: '12.05.18.1001', alias: ['BERANDAN BARAT', 'BRANDAN BARAT'] },
  { nama: 'Batang Serangan', kode: '12.05.19.1001', alias: ['BATANG SERANGAN'] },
  { nama: 'Sawit Seberang', kode: '12.05.20.1001', alias: ['SAWIT SEBERANG'] },
  { nama: 'Sirapit', kode: '12.05.21.2003', alias: ['SIRAPIT'] },
  { nama: 'Kutambaru', kode: '12.05.22.2008', alias: ['KUTAMBARU'] },
  { nama: 'Pematang Jaya', kode: '12.05.23.2005', alias: ['PEMATANG JAYA'] },
];

export const LABEL = { biru: 'Aman', kuning: 'Waspada', merah: 'Darurat' };
const URUTAN = { biru: 1, kuning: 2, merah: 3 };

let cacheRss = null;
const cacheCap = new Map();
const cacheCuaca = new Map();

async function ambilTeks(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.text();
}

function decode(s) {
  return s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'");
}

function ambilTag(blok, tag) {
  const m = blok.match(new RegExp('<' + tag + '>([\\s\\S]*?)</' + tag + '>'));
  return m ? decode(m[1].trim()) : '';
}

// Daftar peringatan dini BMKG untuk Sumatera Utara
async function peringatanSumut() {
  if (cacheRss && Date.now() - cacheRss.waktu < 3 * MENIT) return cacheRss.data;
  const xml = await ambilTeks(RSS_URL);
  const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)]
    .map((m) => ({
      judul: ambilTag(m[1], 'title'),
      link: ambilTag(m[1], 'link'),
      deskripsi: ambilTag(m[1], 'description'),
    }))
    .filter((it) => /Sumatera Utara/i.test(it.judul));
  cacheRss = { data: items, waktu: Date.now() };
  return items;
}

// Detail CAP: tingkat keparahan dan waktu berakhir
async function detailCap(link) {
  const e = cacheCap.get(link);
  if (e && Date.now() - e.waktu < 30 * MENIT) return e.data;
  const teks = await ambilTeks(link);
  const data = { keparahan: ambilTag(teks, 'severity'), berakhir: ambilTag(teks, 'expires') };
  cacheCap.set(link, { data, waktu: Date.now() });
  return data;
}

// Kecamatan Langkat yang disebut dalam deskripsi peringatan
function kecamatanTerdampak(deskripsi) {
  const m = deskripsi.match(/khususnya di ([^.]*)\./i);
  if (!m) return [];
  const daftar = m[1].split(',').map((s) => s.trim().toUpperCase());
  return KECAMATAN.filter((k) => k.alias.some((a) => daftar.includes(a)));
}

// Prakiraan terkini: slot 3 jam terakhir yang sudah lewat
async function prakiraan(kode) {
  const e = cacheCuaca.get(kode);
  if (e && Date.now() - e.waktu < 30 * MENIT) return e.data;
  const json = await (await fetch(PRAKIRAAN_URL + kode)).json();
  const semua = ((json.data && json.data[0] && json.data[0].cuaca) || []).flat();
  const sekarang = Date.now();
  let pilih = null;
  for (const s of semua) {
    const t = Date.parse(s.utc_datetime.replace(' ', 'T') + 'Z');
    if (t <= sekarang) pilih = s;
  }
  pilih = pilih || semua[0];
  const data = pilih
    ? { suhu: pilih.t, cuaca: pilih.weather_desc, ikon: pilih.image, waktu: pilih.local_datetime }
    : null;
  cacheCuaca.set(kode, { data, waktu: Date.now() });
  return data;
}

function statusDari(keparahan) {
  if (keparahan === 'Extreme' || keparahan === 'Severe') return 'merah';
  if (keparahan === 'Moderate') return 'kuning';
  return 'biru';
}

// Data lengkap untuk halaman Pantau Cuaca dan kartu di beranda. Null jika gagal.
export async function getSiaga() {
  try {
    const sekarang = Date.now();
    let rssOk = true;
    const [peringatan, cuacaList] = await Promise.all([
      peringatanSumut().catch(() => { rssOk = false; return []; }),
      Promise.all(KECAMATAN.map((k) => prakiraan(k.kode).catch(() => null))),
    ]);

    const per = new Map(KECAMATAN.map((k) => [k.nama, []]));
    for (const it of peringatan) {
      const cap = await detailCap(it.link).catch(() => null);
      if (!cap) continue;
      if (cap.berakhir && Date.parse(cap.berakhir) < sekarang) continue;
      for (const k of kecamatanTerdampak(it.deskripsi)) {
        per.get(k.nama).push({ judul: it.judul, keparahan: cap.keparahan, berakhir: cap.berakhir });
      }
    }

    const kecamatan = KECAMATAN.map((k, i) => {
      const daftar = per.get(k.nama);
      const status = daftar.reduce((m, p) => (
        URUTAN[statusDari(p.keparahan)] > URUTAN[m] ? statusDari(p.keparahan) : m
      ), 'biru');
      return { nama: k.nama, status, cuaca: cuacaList[i], peringatan: daftar };
    });

    return {
      sumber: 'BMKG',
      diperbarui: new Date().toISOString(),
      peringatanTersedia: rssOk,
      kecamatan,
    };
  } catch (e) {
    return null;
  }
}

export function tertinggi(kec) {
  return kec.reduce((m, k) => (URUTAN[k.status] > URUTAN[m] ? k.status : m), 'biru');
}

function grup(desc) {
  const t = String(desc || '').toLowerCase();
  if (/petir/.test(t)) return 'petir';
  if (/hujan/.test(t)) return 'hujan';
  if (/berawan|mendung/.test(t)) return 'berawan';
  return 'cerah';
}

export function kondisi(d) {
  const t = tertinggi(d.kecamatan);
  if (t === 'merah') return 'siklon';
  if (t === 'kuning') return 'waspada';
  const hitung = {};
  d.kecamatan.forEach((k) => {
    if (k.cuaca && k.cuaca.cuaca) {
      const g = grup(k.cuaca.cuaca);
      hitung[g] = (hitung[g] || 0) + 1;
    }
  });
  let best = 'cerah';
  let n = -1;
  Object.keys(hitung).forEach((g) => {
    if (hitung[g] > n) { n = hitung[g]; best = g; }
  });
  return best;
}

function sinar() {
  let s = '';
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    s += '<line x1="' + (48 + Math.cos(a) * 28).toFixed(1) + '" y1="' + (48 + Math.sin(a) * 28).toFixed(1) +
      '" x2="' + (48 + Math.cos(a) * 40).toFixed(1) + '" y2="' + (48 + Math.sin(a) * 40).toFixed(1) +
      '" stroke="#FFB020" stroke-width="5" stroke-linecap="round"/>';
  }
  return s;
}

const AWAN = '<path d="M26 62a14 14 0 0 1 4-27 18 18 0 0 1 34 4 12 12 0 0 1 2 23z" fill="#EEF3FF" stroke="#8FA8E8" stroke-width="2.5"/>';
const AWAN_GELAP = '<path d="M26 60a14 14 0 0 1 4-27 18 18 0 0 1 34 4 12 12 0 0 1 2 23z" fill="#C9D3E8" stroke="#5E6F99" stroke-width="2.5"/>';

const SVG = {
  cerah: '<g class="pc-putar">' + sinar() + '</g><circle cx="48" cy="48" r="18" fill="#FFB020"/>',
  berawan: '<circle cx="36" cy="36" r="12" fill="#FFB020" opacity=".85"/>' + AWAN,
  hujan: AWAN_GELAP +
    '<g stroke="#2D5CF0" stroke-width="4" stroke-linecap="round">' +
    '<line x1="36" y1="70" x2="32" y2="84"/><line x1="50" y1="70" x2="46" y2="84"/><line x1="64" y1="70" x2="60" y2="84"/></g>',
  petir: AWAN_GELAP + '<polygon points="50,64 41,80 49,80 45,92 58,74 50,74" fill="#FFB020"/>',
  waspada: AWAN_GELAP +
    '<path d="M48 66 L38 86 H58 Z" fill="#F59E0B"/><rect x="47" y="72" width="2.5" height="7" fill="#fff"/><circle cx="48.2" cy="82" r="1.4" fill="#fff"/>',
  siklon: '<g class="pc-siklon">' +
    '<path d="M48 12a36 36 0 1 1-33 22" fill="none" stroke="#5A2FCF" stroke-width="6" stroke-linecap="round"/>' +
    '<path d="M48 26a22 22 0 1 1-20 13" fill="none" stroke="#2D5CF0" stroke-width="5" stroke-linecap="round"/>' +
    '<circle cx="48" cy="48" r="4" fill="#5A2FCF"/></g>',
};

export function svgKondisi(k) {
  return SVG[k] || SVG.cerah;
}
