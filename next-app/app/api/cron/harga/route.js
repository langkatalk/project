import { NextResponse, after } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const KOMODITAS = [
  'Beras Premium', 'Beras Medium', 'Minyak Goreng Curah', 'Minyak Goreng Kemasan',
  'Daging Ayam Ras', 'Telur Ayam Ras', 'Cabai Rawit Merah', 'Bawang Merah',
  'Gula Pasir', 'Daging Sapi',
];
const PROVINSI = 'Sumatera Utara';
const SUMBER = 'Bapanas / PIHPS via API Indonesia';

const BASE_URL = 'https://use.apiindonesia.id/api/v1/harga-pangan/harga';
const NAMA_HEADER_KEY = 'x-api-key';

function bulan(geser) {
  const d = new Date(Date.now() + 7 * 3600 * 1000);
  d.setUTCMonth(d.getUTCMonth() + geser);
  return d.toISOString().slice(0, 7);
}

function sb() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
}

async function cariBulan(komoditas, apiKey, periode) {
  const q = new URLSearchParams({
    tingkat: 'konsumen',
    wilayah: 'provinsi',
    provinsi: 'sumatera utara',
    komoditas: komoditas.toLowerCase(),
    dari: periode,
    sampai: periode,
    limit: '20',
  });
  const r = await fetch(BASE_URL + '?' + q.toString(), {
    headers: { [NAMA_HEADER_KEY]: apiKey },
    cache: 'no-store',
  });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const j = await r.json();
  if (!j.success) throw new Error('Respons tidak sukses');
  const cocok = (j.data || []).filter(
    (x) => String(x.kode_provinsi) === '12' || /sumatera utara/i.test(x.provinsi || ''),
  );
  return cocok[0] || null;
}

async function ambilHarga(komoditas, apiKey) {
  for (const g of [0, -1, -2, -3]) {
    const x = await cariBulan(komoditas, apiKey, bulan(g));
    if (x) return { harga: x.harga, tanggal: x.tanggal, satuan: null };
  }
  throw new Error('Data 4 bulan terakhir belum tersedia untuk Sumatera Utara');
}

// Pengecekan sementara: daftar provinsi yang ada datanya untuk satu komoditas
async function cekProvinsi(apiKey) {
  try {
    const q = new URLSearchParams({
      tingkat: 'konsumen',
      wilayah: 'provinsi',
      komoditas: 'beras premium',
      dari: bulan(-3),
      sampai: bulan(0),
      limit: '50',
    });
    const r = await fetch(BASE_URL + '?' + q.toString(), {
      headers: { [NAMA_HEADER_KEY]: apiKey },
      cache: 'no-store',
    });
    const j = await r.json();
    const nama = [...new Set((j.data || []).map((x) => x.provinsi))];
    return { status: r.status, total: j.meta && j.meta.total, provinsi: nama.slice(0, 40) };
  } catch (e) {
    return { error: e.message };
  }
}

async function jalankanJob(apiKey) {
  const db = sb();

  let idCatat = null;
  const { data: catat, error: errMulai } = await db
    .from('cron_runs')
    .insert({ job: 'harga', status: 'berjalan' })
    .select('id')
    .single();
  if (errMulai) console.error('[cron harga] gagal mencatat mulai:', errMulai.message);
  else idCatat = catat.id;

  async function catatSelesai(status, ringkasan) {
    if (!idCatat) return;
    const { error } = await db.from('cron_runs').update({
      status,
      selesai_at: new Date().toISOString(),
      ringkasan,
    }).eq('id', idCatat);
    if (error) console.error('[cron harga] gagal mencatat selesai:', error.message);
  }

  try {
    const hasil = await Promise.allSettled(
      KOMODITAS.map((k) => ambilHarga(k, apiKey).then((h) => ({ k, h }))),
    );

    const draf = [];
    const gagal = [];
    hasil.forEach((r, i) => {
      if (r.status === 'fulfilled') {
        const { k, h } = r.value;
        draf.push({
          komoditas: k,
          harga: h.harga,
          satuan: h.satuan,
          tanggal: h.tanggal,
          sumber: SUMBER,
          status: 'DRAFT',
        });
      } else {
        gagal.push({ komoditas: KOMODITAS[i], pesan: r.reason && r.reason.message });
      }
    });

    if (draf.length) {
      const { error } = await db.from('notifikasi_redaksi').insert(
        draf.map((d) => ({
          jenis: 'harga',
          status: 'DRAFT',
          judul: 'Harga ' + d.komoditas + ' – ' + PROVINSI + ' (' + d.tanggal + ')',
          isi: d,
          sumber: SUMBER,
        })),
      );
      if (error) throw new Error('Simpan draf gagal: ' + error.message);
    }

    const debug = await cekProvinsi(apiKey);
    await catatSelesai('berhasil', { tersimpan: draf.length, gagal, debug });
    console.log('[cron harga] selesai: tersimpan', draf.length, 'gagal', gagal.length);
  } catch (e) {
    console.error('[cron harga] gagal:', e.message);
    await catatSelesai('gagal', { pesan: e.message });
  }
}

export async function GET(request) {
  const secret = process.env.CRON_SECRET;
  const kirim = String(request.headers.get('authorization') || '');
  if (!secret || kirim !== 'Bearer ' + secret) {
    return NextResponse.json({ ok: false, pesan: 'Tidak diizinkan' }, { status: 401 });
  }

  const apiKey = process.env.API_INDONESIA_KEY;
  if (!apiKey) {
    return NextResponse.json({ ok: false, pesan: 'API_INDONESIA_KEY belum diatur' }, { status: 500 });
  }

  after(() => jalankanJob(apiKey));

  return NextResponse.json({ ok: true, pesan: 'Job harga dimulai. Hasil dicatat di cron_runs.' }, { status: 202 });
}
