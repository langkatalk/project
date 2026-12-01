import { NextResponse, after } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

const SPSE = 'https://spse.inaproc.id';
const JENIS = ['lelang', 'nontender'];
const TAB = ['Pengumuman', 'Peserta', 'Hasil Evaluasi', 'Pemenang', 'Pemenang Berkontrak'];
const MAKS_PER_JALAN = 10;
const JEDA_MS = 400;

function sb() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
}

const jeda = (ms) => new Promise((r) => setTimeout(r, ms));

function bersih(s) {
  return String(s || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

async function ambil(url) {
  const r = await fetch(url, { cache: 'no-store', headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36', 'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8', 'Accept-Language': 'id-ID,id;q=0.9,en;q=0.8' } });
  if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + url);
  return r.text();
}

function tabel(html) {
  const hasil = [];
  for (const tr of html.match(/<tr[\s\S]*?<\/tr>/gi) || []) {
    const sel = [...tr.matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)]
      .map((m) => bersih(m[1]))
      .filter((x) => x !== '');
    if (sel.length) hasil.push(sel);
  }
  return hasil;
}

function tautan(html, dasar) {
  return [...html.matchAll(/<a[^>]*?href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi)].map((m) => ({
    teks: bersih(m[2]),
    href: new URL(m[1], dasar).href,
  }));
}

// Daftar paket dari halaman pertama tiap jenis (paket terbaru)
async function daftarDariHalaman(jenis) {
  const url = SPSE + '/langkatkab/' + jenis;
  const html = await ambil(url);
  const peta = new Map();
  for (const m of html.matchAll(/href="([^"]*\/langkatkab\/(lelang|nontender)\/(\d+)[^"]*)"/gi)) {
    if (!peta.has(m[3])) peta.set(m[3], { kode: m[3], jenis: m[2], href: new URL(m[1], url).href });
  }
  return [...peta.values()];
}

async function ambilDetail(p) {
  const htmlUtama = await ambil(p.href);
  const menu = tautan(htmlUtama, p.href);
  const halaman = { Pengumuman: { baris: tabel(htmlUtama), tautan: menu } };
  for (const nama of TAB.slice(1)) {
    const a = menu.find((x) => x.teks.toLowerCase() === nama.toLowerCase());
    if (!a) { halaman[nama] = null; continue; }
    await jeda(JEDA_MS);
    const h = await ambil(a.href);
    halaman[nama] = { baris: tabel(h), tautan: tautan(h, a.href) };
  }
  return halaman;
}

// Ambil nilai dari baris "Label | Nilai"
function nilai(baris, label) {
  for (const b of baris) {
    const i = b.findIndex((x) => x.toLowerCase() === label.toLowerCase());
    if (i >= 0 && b[i + 1]) return b[i + 1];
  }
  return '';
}

// Sumber dana ada di tabel: baris judul "Sumber Dana", lalu baris isinya
function sumberDana(baris) {
  for (let i = 0; i < baris.length; i++) {
    const idx = baris[i].findIndex((x) => x === 'Sumber Dana');
    if (idx >= 0 && baris[i + 1]) return baris[i + 1][idx] || '';
  }
  return '';
}

// Pemenang hanya dianggap ada setelah kontrak (tab Pemenang Berkontrak punya baris isi)
function pemenangKontrak(tab) {
  if (!tab || !tab.baris) return null;
  const b = tab.baris;
  for (let i = 0; i < b.length - 1; i++) {
    const h = b[i];
    if (h.includes('Nama Pemenang') && h.includes('Harga Kontrak')) {
      const d = b[i + 1];
      if (d.includes('Nama Pemenang')) continue;
      const nama = d[h.indexOf('Nama Pemenang')] || '';
      if (!nama) return null;
      return {
        nama,
        alamat: d[h.indexOf('Alamat')] || '',
        harga: d[h.indexOf('Harga Kontrak')] || '',
      };
    }
  }
  return null;
}

function ringkas(rec) {
  const p = (rec.halaman && rec.halaman.Pengumuman && rec.halaman.Pengumuman.baris) || [];
  const kontrak = pemenangKontrak(rec.halaman && rec.halaman['Pemenang Berkontrak']);
  const tahap = nilai(p, 'Tahap Tender Saat Ini') || nilai(p, 'Tahap Paket Saat Ini');
  return {
    tahap,
    kartu: {
      judul: nilai(p, 'Nama Tender') || rec.nama_tampil || '',
      sumber_dana: sumberDana(p),
      tanggal: nilai(p, 'Tanggal Pembuatan'),
      satuan_kerja: nilai(p, 'Satuan Kerja'),
      metode: nilai(p, 'Metode Pengadaan'),
      tahun_anggaran: nilai(p, 'Tahun Anggaran'),
      pagu: nilai(p, 'Nilai Pagu Paket'),
      lokasi: nilai(p, 'Lokasi Pekerjaan'),
      pemenang: kontrak ? kontrak.nama : '',
      harga: kontrak ? kontrak.harga : '',
      alamat: kontrak ? kontrak.alamat : '',
    },
  };
}

async function jalankanJob() {
  const db = sb();

  let idCatat = null;
  const { data: catat, error: errMulai } = await db
    .from('cron_runs')
    .insert({ job: 'lpse', status: 'berjalan' })
    .select('id')
    .single();
  if (errMulai) console.error('[cron lpse] gagal mencatat mulai:', errMulai.message);
  else idCatat = catat.id;

  async function catatSelesai(status, ringkasan) {
    if (!idCatat) return;
    const { error } = await db.from('cron_runs').update({
      status,
      selesai_at: new Date().toISOString(),
      ringkasan,
    }).eq('id', idCatat);
    if (error) console.error('[cron lpse] gagal mencatat selesai:', error.message);
  }

  try {
    const { data: ada, error: errAda } = await db
      .from('lpse_paket')
      .select('kode, jenis, nama_tampil, tahap, halaman, kartu, diambil_pada');
    if (errAda) throw new Error('Baca database gagal: ' + errAda.message);
    const peta = new Map((ada || []).map((r) => [r.kode, r]));

    // Paket lama yang belum punya kartu: dibuat dari data yang sudah ada, tanpa ambil ulang dari LPSE
    const isiUlang = [];
    for (const r of ada || []) {
      if (!r.kartu && r.halaman) {
        const s = ringkas(r);
        isiUlang.push({ kode: r.kode, tahap: s.tahap || r.tahap, satuan_kerja: s.kartu.satuan_kerja, kartu: s.kartu });
      }
    }

    // Daftar terbaru dari LPSE
    const daftar = [];
    for (const j of JENIS) daftar.push(...(await daftarDariHalaman(j)));

    // Yang baru, atau yang belum sampai tahap kontrak. Yang paling lama belum dicek didahulukan.
    const antrian = daftar
      .filter((p) => {
        const r = peta.get(p.kode);
        return !r || !/kontrak/i.test(r.tahap || '');
      })
      .sort((a, b) => {
        const ta = peta.get(a.kode) ? new Date(peta.get(a.kode).diambil_pada || 0).getTime() : 0;
        const tb = peta.get(b.kode) ? new Date(peta.get(b.kode).diambil_pada || 0).getTime() : 0;
        return ta - tb;
      })
      .slice(0, MAKS_PER_JALAN);

    const hasil = [];
    const gagal = [];
    for (const p of antrian) {
      try {
        const halaman = await ambilDetail(p);
        const s = ringkas({ kode: p.kode, nama_tampil: '', halaman });
        hasil.push({
          kode: p.kode,
          jenis: p.jenis,
          nama_tampil: s.kartu.judul,
          tahap: s.tahap,
          satuan_kerja: s.kartu.satuan_kerja,
          halaman,
          kartu: s.kartu,
          diambil_pada: new Date().toISOString(),
        });
      } catch (e) {
        gagal.push({ kode: p.kode, pesan: e.message });
      }
      await jeda(JEDA_MS);
    }

    // Isi ulang kartu lama (hanya update, urutan tidak berubah)
    for (const r of isiUlang) {
      const { error } = await db.from('lpse_paket')
        .update({ tahap: r.tahap, satuan_kerja: r.satuan_kerja, kartu: r.kartu })
        .eq('kode', r.kode);
      if (error) throw new Error('Isi ulang ' + r.kode + ' gagal: ' + error.message);
    }

    // Paket baru dimasukkan; paket lama diperbarui tanpa mengubah tanggal masuknya
    for (const r of hasil) {
      const { kode, ...isi } = r;
      const q = peta.has(kode)
        ? db.from('lpse_paket').update(isi).eq('kode', kode)
        : db.from('lpse_paket').insert({ kode, ...isi });
      const { error } = await q;
      if (error) throw new Error('Simpan ' + kode + ' gagal: ' + error.message);
    }

    await catatSelesai('berhasil', {
      daftar_lpse: daftar.length,
      diproses: hasil.length,
      isi_ulang_kartu: isiUlang.length,
      gagal_jumlah: gagal.length,
      gagal,
    });
    console.log('[cron lpse] selesai');
  } catch (e) {
    console.error('[cron lpse] gagal:', e.message);
    await catatSelesai('gagal', { pesan: e.message });
  }
}

export async function GET(request) {
  const secret = process.env.CRON_SECRET;
  const kirim = String(request.headers.get('authorization') || '');
  if (!secret || kirim !== 'Bearer ' + secret) {
    return NextResponse.json({ ok: false, pesan: 'Tidak diizinkan' }, { status: 401 });
  }

  after(() => jalankanJob());

  return NextResponse.json({ ok: true, pesan: 'Job LPSE dimulai. Hasil dicatat di cron_runs.' }, { status: 202 });
}
