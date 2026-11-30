import { NextResponse, after } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const BASE = 'https://api-sp2kp.kemendag.go.id';
const KODE_SUMUT = '12';
const BATCH = 10;

function sb() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
}

async function ambilJson(url) {
  const r = await fetch(url, { cache: 'no-store' });
  if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + url.split('?')[0]);
  return r.json();
}

function satuanDari(nama) {
  return /minyak/i.test(nama) ? 'lt' : 'kg';
}

// Semua varian aktif dari SP2KP (beras, minyak, daging, telur, cabai, bawang, gula, dst.)
async function semuaVarian() {
  const j = await ambilJson(BASE + '/master/api/komoditas?take=1000000000&tipe_komoditas_id=1&is_active=true');
  const hasil = [];
  (j.data || []).forEach((k) => {
    if (k.is_active === false) return;
    (k.variants || []).forEach((v) => {
      if (v.is_active === false || !v.nama) return;
      const nama = v.nama.trim();
      hasil.push({ id: v.id, nama, satuan: satuanDari(nama) });
    });
  });
  return hasil;
}

async function tanggalTerbaru() {
  const j = await ambilJson(BASE + '/report/api/latest-price-dates?tipe_komoditas_id=1');
  return j.data.tanggal;
}

async function hargaSumut(variantId, tanggal) {
  const j = await ambilJson(
    BASE + '/report/api/average-price/province-comparison?variant_id=' + variantId + '&tanggal=' + tanggal,
  );
  const it = ((j.data && j.data.items) || []).find((x) => String(x.kode_provinsi) === KODE_SUMUT);
  if (!it) throw new Error('Data Sumatera Utara tidak ada');
  return {
    harga: Math.round(it.harga),
    harga_sebelumnya: Math.round(it.harga_sebelumnya),
  };
}

async function jalankanJob() {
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
    const [varian, tanggal] = await Promise.all([semuaVarian(), tanggalTerbaru()]);

    const hasil = [];
    const gagal = [];
    for (let i = 0; i < varian.length; i += BATCH) {
      const potong = varian.slice(i, i + BATCH);
      const r = await Promise.allSettled(
        potong.map((v) => hargaSumut(v.id, tanggal).then((h) => ({ ...v, ...h }))),
      );
      r.forEach((x, j) => {
        if (x.status === 'fulfilled') hasil.push(x.value);
        else gagal.push({ komoditas: potong[j].nama, pesan: x.reason && x.reason.message });
      });
    }

    if (hasil.length) {
      const { error } = await db.from('harga_pangan').upsert(
        hasil.map((h) => ({
          variant_id: h.id,
          komoditas: h.nama,
          harga: h.harga,
          harga_sebelumnya: h.harga_sebelumnya,
          satuan: h.satuan,
          tanggal,
          updated_at: new Date().toISOString(),
        })),
        { onConflict: 'variant_id' },
      );
      if (error) throw new Error('Simpan harga gagal: ' + error.message);
    }

    await catatSelesai('berhasil', {
      tanggal,
      tersimpan: hasil.length,
      gagal_jumlah: gagal.length,
      gagal,
    });
    console.log('[cron harga] selesai: tersimpan', hasil.length, 'gagal', gagal.length);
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

  after(() => jalankanJob());

  return NextResponse.json({ ok: true, pesan: 'Job harga dimulai. Hasil dicatat di cron_runs.' }, { status: 202 });
}
