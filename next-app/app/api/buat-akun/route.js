// Endpoint pembuat akun. Hanya direktur yang sudah masuk yang boleh memakai ini.
// Butuh environment variable di Vercel: SUPABASE_SERVICE_ROLE_KEY (kunci rahasia, jangan ditulis di kode).

import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

const SUPABASE_URL = 'https://wzobvwdsnhnuvcbtalpa.supabase.co';
const ROLE_BOLEH = ['direktur', 'pemred', 'redaktur', 'editor', 'reporter', 'kontributor'];
const REGEX_EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const REGEX_USERNAME = /^[a-z0-9_.]{3,24}$/;

function kirim(kode, pesan, ekstra) {
  return NextResponse.json({ ok: kode < 300, pesan, ...(ekstra || {}) }, { status: kode });
}

function pesanDariSupabase(d, cadangan) {
  return (d && (d.msg || d.error_description || d.message)) || cadangan;
}

async function ambilData(kunci, path) {
  const r = await fetch(SUPABASE_URL + '/rest/v1/' + path, {
    headers: { apikey: kunci, Authorization: 'Bearer ' + kunci },
  });
  if (!r.ok) throw new Error('Gagal membaca data dari database');
  return r.json();
}

function kirimData(kunci, metode, path, isi) {
  return fetch(SUPABASE_URL + '/rest/v1/' + path, {
    method: metode,
    headers: {
      apikey: kunci,
      Authorization: 'Bearer ' + kunci,
      'Content-Type': 'application/json',
      Prefer: 'return=minimal',
    },
    body: JSON.stringify(isi),
  });
}

export async function POST(request) {
  const kunciAdmin = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const kunciPublik = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!kunciAdmin || !kunciPublik) return kirim(500, 'Server belum dikonfigurasi. Hubungi pengelola.');

  const token = String(request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!token) return kirim(401, 'Silakan masuk dulu.');

  // 1. Siapa yang memanggil? Dicek ke Supabase, bukan dari data yang dikirim browser.
  const siapa = await fetch(SUPABASE_URL + '/auth/v1/user', {
    headers: { apikey: kunciPublik, Authorization: 'Bearer ' + token },
  });
  if (!siapa.ok) return kirim(401, 'Sesi tidak valid. Masuk ulang.');
  const user = await siapa.json();

  // 2. Jabatan pemanggil diambil dari database
  const daftarMe = await ambilData(kunciAdmin,
    'profiles?id=eq.' + encodeURIComponent(user.id) + '&select=id,full_name,role,is_active');
  const me = daftarMe[0];
  if (!me || me.is_active === false) return kirim(403, 'Akun tidak aktif.');
  if (me.role !== 'direktur') return kirim(403, 'Hanya direktur yang boleh membuat akun.');

  // 3. Validasi isian
  const b = await request.json().catch(() => ({}));
  const nama = String(b.full_name || '').trim();
  const username = String(b.username || '').trim().toLowerCase();
  const email = String(b.email || '').trim().toLowerCase();
  const sandi = String(b.password || '');
  const role = String(b.role || '');
  const desk = String(b.desk || '').trim() || null;
  const alasan = String(b.alasan || '').trim();

  if (nama.length < 3) return kirim(400, 'Nama minimal 3 karakter.');
  if (!REGEX_USERNAME.test(username)) return kirim(400, 'Nama pengguna 3-24 karakter: huruf kecil, angka, titik, garis bawah.');
  if (!REGEX_EMAIL.test(email)) return kirim(400, 'Email belum benar.');
  if (sandi.length < 8) return kirim(400, 'Kata sandi awal minimal 8 karakter.');
  if (ROLE_BOLEH.indexOf(role) === -1) return kirim(400, 'Jabatan tidak dikenal.');
  if (alasan.length < 10) return kirim(400, 'Alasan minimal 10 karakter.');

  // 4. Email dan nama pengguna belum boleh dipakai
  const cekEmail = await ambilData(kunciAdmin, 'profiles?email=eq.' + encodeURIComponent(email) + '&select=id');
  const cekUser = await ambilData(kunciAdmin, 'profiles?username=eq.' + encodeURIComponent(username) + '&select=id');
  if (cekEmail.length || cekUser.length) return kirim(409, 'Email atau nama pengguna sudah dipakai.');

  // 5. Buat akun login. Email langsung dianggap terkonfirmasi, tanpa undangan.
  const buat = await fetch(SUPABASE_URL + '/auth/v1/admin/users', {
    method: 'POST',
    headers: {
      apikey: kunciAdmin,
      Authorization: 'Bearer ' + kunciAdmin,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      email,
      password: sandi,
      email_confirm: true,
      user_metadata: { username, full_name: nama },
    }),
  });
  const hasilBuat = await buat.json();
  if (!buat.ok) return kirim(400, pesanDariSupabase(hasilBuat, 'Gagal membuat akun.'));
  const idBaru = hasilBuat.id;

  // 6. Profil dibuat otomatis oleh database. Di sini diisi jabatan, meja, dan status.
  const upd = await kirimData(kunciAdmin, 'PATCH', 'profiles?id=eq.' + idBaru, {
    role, desk, is_active: true, status_akun: 'aktif',
  });
  if (!upd.ok) {
    return kirim(500, 'Akun dibuat, tapi jabatan belum tersimpan. Hubungi pengelola.', { id: idBaru });
  }

  // 7. Catat di log. Kata sandi tidak pernah dicatat.
  await kirimData(kunciAdmin, 'POST', 'audit_logs', {
    actor_id: me.id,
    actor_name: me.full_name,
    actor_role: 'direktur',
    target_type: 'profile',
    target_id: idBaru,
    action: 'buat_akun',
    detail: { username, role, desk, alasan },
  });

  return kirim(200, 'Akun ' + nama + ' berhasil dibuat sebagai ' + role + '.', { id: idBaru });
}
