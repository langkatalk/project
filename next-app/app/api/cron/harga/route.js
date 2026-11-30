import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const KOMODITAS = [
  'Beras Premium', 'Beras Medium', 'Minyak Goreng Curah', 'Minyak Goreng Kemasan',
  'Daging Ayam Ras', 'Telur Ayam Ras', 'Cabai Rawit Merah', 'Bawang Merah',
  'Gula Pasir', 'Daging Sapi',
];
const KODE_SUMUT = '12';
const PROVINSI = 'Sumatera Utara';
const SUMBER = 'Bapanas / PIHPS via API Indonesia';

const BASE_URL = 'https://use.apiindonesia.id/api/v1/harga-pangan/harga';
const NAMA_HEADER_KEY = 'x-api-key';

// Bulan dalam format YYYY-MM menurut waktu Jakarta, geser sejumlah bulan
function bulan(geser) {
  const d = new Date(Date.now() + 7 * 3600 * 1000);
  d.setUTCMonth(d.getUTCMonth() + geser);
  return d.toISOString().slice(0, 7);
}

async function cariBulan(komoditas, apiKey, periode) {
  const q = new URLSearchParams({
    tingkat: 'konsumen',
    wilayah: 'provinsi',
    provinsi: KODE_SUMUT,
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
    (x) => String(x.kode_provinsi) === KODE_SUMUT || /sumatera utara/i.test(x.provinsi || ''),
  );
  return cocok[0] || null;
}

// Data bulanan: coba bulan ini, kalau belum terbit pakai bulan lalu
async function ambilHarga(komoditas, apiKey) {
  let x = await cariBulan(komoditas, apiKey, bulan(0));
  if (!x) x = await cariBulan(komoditas, apiKey, bulan(-1));
  if (!x) throw new Error('Data bulan ini dan bulan lalu belum tersedia');
  return { harga: x.harga, tanggal: x.tanggal, satuan: null };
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

  const draf = [];
  const gagal = [];
  for (const k of KOMODITAS) {
    try {
      const h = await ambilHarga(k, apiKey);
      draf.push({
        komoditas: k,
        harga: h.harga,
        satuan: h.satuan,
        tanggal: h.tanggal,
        sumber: SUMBER,
        status: 'DRAFT',
      });
    } catch (e) {
      gagal.push({ komoditas: k, pesan: e.message });
    }
  }

  if (draf.length) {
    const sb = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL,
      process.env.SUPABASE_SERVICE_ROLE_KEY,
    );
    const { error } = await sb.from('notifikasi_redaksi').insert(
      draf.map((d) => ({
        jenis: 'harga',
        status: 'DRAFT',
        judul: 'Harga ' + d.komoditas + ' – ' + PROVINSI + ' (' + d.tanggal + ')',
        isi: d,
        sumber: SUMBER,
      })),
    );
    if (error) {
      return NextResponse.json({ ok: false, pesan: error.message }, { status: 500 });
    }
  }

  return NextResponse.json({ ok: true, tersimpan: draf.length, gagal });
}
