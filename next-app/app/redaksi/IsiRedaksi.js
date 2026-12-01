'use client';

// Isi menu Naskah, Komentar, dan Log di Ruang Redaksi.
// Perubahan status naskah lewat fungsi resmi di database (advance_article, dst.).

import StatistikOverview from './StatistikOverview';
import LpseMenu from './LpseMenu';
import { useEffect, useState } from 'react';
import { getSupabase } from '../../lib/supabase';
import AksesRedaksi from './AksesRedaksi';
import { BreakingRedaksi, IklanRedaksi, HalamanLegalRedaksi } from './MenuLainnya';
import { PengaturanSitus, KategoriRedaksi, ZonaPinRedaksi, NotifikasiRedaksi, ProfilSaya } from './MenuSistem';

const LABEL_STATUS = {
  draf: 'Draf', draft: 'Draf', diajukan: 'Diajukan', disunting: 'Disunting',
  ditinjau: 'Ditinjau', revisi: 'Revisi', terbit: 'Terbit', arsip: 'Arsip',
};
const STAF = ['direktur', 'pemred', 'redaktur', 'editor'];
const FILTER_NASKAH = [
  { id: 'semua', nama: 'Semua' },
  { id: 'draf', nama: 'Draf' },
  { id: 'proses', nama: 'Diajukan & proses' },
  { id: 'revisi', nama: 'Revisi' },
  { id: 'terbit', nama: 'Terbit' },
  { id: 'arsip', nama: 'Arsip' },
  { id: 'sampah', nama: 'Sampah' },
];
const FILTER_KOMEN = [
  { id: 'menunggu', nama: 'Menunggu' },
  { id: 'disetujui', nama: 'Disetujui' },
  { id: 'ditolak', nama: 'Ditolak' },
];

function tgl(d) {
  return d ? new Date(d).toLocaleDateString('id-ID', {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta',
  }) : '';
}

function cocokFilter(a, f) {
  const sampah = !!a.deleted_at;
  const st = a.status || 'draf';
  if (f === 'sampah') return sampah;
  if (sampah) return false;
  if (f === 'semua') return true;
  if (f === 'draf') return st === 'draf' || st === 'draft';
  if (f === 'proses') return ['diajukan', 'disunting', 'ditinjau'].includes(st);
  if (f === 'revisi') return st === 'revisi';
  if (f === 'terbit') return st === 'terbit';
  if (f === 'arsip') return st === 'arsip';
  return false;
}

// Tombol yang muncul mengikuti peran dan status. Aturan sebenarnya tetap dijaga database.
function aksiNaskah(a, p) {
  const r = p.role;
  const st = a.status || 'draf';
  const saya = a.author_id === p.id;
  const staf = STAF.includes(r);
  const b = [];

  if (a.deleted_at) {
    if (r === 'direktur' || r === 'pemred' || (saya && st !== 'terbit')) {
      b.push(['pulihkan_sampah', 'Pulihkan dari sampah', 'utama']);
    }
    return b;
  }
  if ((st === 'draf' || st === 'draft' || st === 'revisi') && (saya || r === 'direktur')) b.push(['ajukan', 'Ajukan', 'utama']);
  if (st === 'diajukan' && (r === 'editor' || r === 'direktur')) b.push(['sunting', 'Mulai sunting', 'utama']);
  if (st === 'disunting' && (r === 'redaktur' || r === 'direktur')) b.push(['tinjau', 'Teruskan ke pemred', 'utama']);
  if (st === 'ditinjau' && (r === 'pemred' || r === 'direktur')) b.push(['terbitkan', 'Terbitkan', 'setuju']);
  if (['diajukan', 'disunting', 'ditinjau'].includes(st) && staf) b.push(['revisi', 'Minta revisi', 'tolak']);
  if (st === 'terbit' && (r === 'pemred' || r === 'direktur')) b.push(['arsipkan', 'Tarik ke arsip', 'keluar']);
  if (st === 'arsip' && (saya || r === 'pemred' || r === 'direktur')) b.push(['pulihkan', 'Pulihkan ke Diajukan', 'utama']);
  if (a.is_exclusive && (r === 'pemred' || r === 'direktur')) {
    b.push(['hakjawab', a.hak_jawab ? 'Ubah hak jawab' : 'Isi hak jawab', '']);
  }
  if (st !== 'terbit' && ((saya && (st === 'draf' || st === 'draft')) || r === 'direktur')) {
    b.push(['ke_sampah', 'Ke sampah', 'tolak']);
  }
  return b;
}

/* ---------- Naskah ---------- */

function BarisNaskah({ a, profil, sibuk, onAksi }) {
  const st = a.status || 'draf';
  const lencana = a.deleted_at
    ? <span className="rd-status arsip">Sampah</span>
    : <span className={'rd-status ' + st}>{LABEL_STATUS[st] || st}</span>;

  return (
    <article className="rd-baris">
      <p className="rd-baris-judul">{a.title || '(Tanpa judul)'}</p>
      <p className="rd-baris-meta">{a.category || 'Umum'} • {a.author_name || 'Redaksi'} • {tgl(a.created_at)}</p>
      <div>
        {lencana}
        {a.is_exclusive && <span className="rd-status eksklusif"> EKSKLUSIF</span>}
        {a.is_breaking && <span className="rd-status breaking"> BREAKING</span>}
      </div>
      {a.review_note && <p className="rd-baris-meta">Catatan revisi: {a.review_note}</p>}
      {a.hak_jawab && <p className="rd-baris-meta">Hak jawab: {a.hak_jawab}</p>}
      <div className="rd-baris-aksi">
        <a className="btn-xs" href={'/redaksi/pratinjau/' + a.id} target="_blank" rel="noopener">Pratinjau</a>
        {a.status === 'revisi' && a.author_id === profil.id && (
          <a className="btn-xs utama" href={'/tulis?id=' + a.id}>Perbaiki &amp; kirim ulang</a>
        )}
        {aksiNaskah(a, profil).map(([act, teks, kelas]) => (
          <button key={act} type="button" disabled={sibuk}
            className={'btn-xs ' + (kelas || '')}
            onClick={() => onAksi(act, a)}>
            {teks}
          </button>
        ))}
      </div>
    </article>
  );
}

function Naskah({ profil, kabarkan }) {
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  const [f, setF] = useState('semua');
  const [sibuk, setSibuk] = useState(false);

  async function muat() {
    const sb = getSupabase();
    if (!sb) return setErr('Koneksi ke database belum siap.');
    const r = await sb.from('articles')
      .select('id,title,status,category,author_id,author_name,created_at,is_exclusive,is_breaking,hak_jawab,review_note,deleted_at')
      .order('created_at', { ascending: false })
      .limit(200);
    if (r.error) return setErr('Gagal memuat naskah: ' + r.error.message);
    setErr('');
    setData(r.data || []);
  }

  useEffect(() => { muat(); }, []);

  async function jalan(act, a) {
    const sb = getSupabase();
    let panggil = null;
    const pindah = (to, note) => sb.rpc('advance_article', { p_id: a.id, p_to: to, p_note: note || null });

    if (act === 'ajukan') panggil = pindah('diajukan');
    else if (act === 'sunting') panggil = pindah('disunting');
    else if (act === 'tinjau') panggil = pindah('ditinjau');
    else if (act === 'terbitkan') {
      if (!confirm('Terbitkan naskah ini sekarang?')) return;
      panggil = pindah('terbit');
    }
    else if (act === 'revisi') {
      const c = prompt('Tulis catatan revisi untuk penulis (wajib):');
      if (c === null) return;
      if (!c.trim()) return kabarkan('Catatan revisi wajib diisi');
      panggil = pindah('revisi', c.trim());
    }
    else if (act === 'arsipkan') {
      if (!confirm('Tarik naskah ini dari situs ke arsip?')) return;
      panggil = sb.rpc('unpublish_article', { p_id: a.id, p_note: null });
    }
    else if (act === 'pulihkan') panggil = sb.rpc('pulihkan_arsip', { p_id: a.id });
    else if (act === 'hakjawab') {
      const t = prompt('Isi hak jawab (kosongkan lalu OK untuk menghapus):', a.hak_jawab || '');
      if (t === null) return;
      panggil = sb.rpc('set_hak_jawab', { p_id: a.id, p_teks: t });
    }
    else if (act === 'ke_sampah') {
      if (!confirm('Pindahkan naskah ini ke sampah?')) return;
      panggil = sb.from('articles').update({ deleted_at: new Date().toISOString() }).eq('id', a.id);
    }
    else if (act === 'pulihkan_sampah') {
      panggil = sb.from('articles').update({ deleted_at: null }).eq('id', a.id);
    }

    if (!panggil) return;
    setSibuk(true);
    const r = await panggil;
    setSibuk(false);

    if (r.error) return kabarkan(r.error.message);
    kabarkan('Berhasil diperbarui');
    muat();
  }

  const semua = data || [];
  const tampil = semua.filter((a) => cocokFilter(a, f));

  return (
    <section className="rd-kotak">
      <h2>Naskah</h2>
      {err && <p className="rd-err">{err}</p>}
      {!data && !err && <p className="rd-kotak-kosong">Memuat naskah…</p>}
      {data && (
        <>
          <div className="rd-chips">
            {FILTER_NASKAH.map((x) => (
              <button key={x.id} type="button" className={'rd-chip' + (x.id === f ? ' on' : '')} onClick={() => setF(x.id)}>
                {x.nama} <span>{semua.filter((a) => cocokFilter(a, x.id)).length}</span>
              </button>
            ))}
          </div>
          {tampil.length
            ? tampil.map((a) => (
                <BarisNaskah key={a.id} a={a} profil={profil} sibuk={sibuk} onAksi={jalan} />
              ))
            : <p className="rd-kotak-kosong">Tidak ada naskah di kategori ini.</p>}
        </>
      )}
    </section>
  );
}

/* ---------- Komentar ---------- */

function Komentar({ profil, kabarkan }) {
  const [f, setF] = useState('menunggu');
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  const lihatKontak = profil.role === 'direktur' || profil.role === 'pemred';

  async function muat(statusPilih) {
    const sb = getSupabase();
    if (!sb) return setErr('Koneksi ke database belum siap.');
    const kolom = 'id,article_id,guest_name,body,status,created_at' + (lihatKontak ? ',guest_email,guest_phone' : '');

    let r = await sb.from('comments')
      .select(kolom + ',articles(title)')
      .eq('status', statusPilih)
      .order('created_at', { ascending: false })
      .limit(100);
    if (r.error) {
      r = await sb.from('comments')
        .select(kolom)
        .eq('status', statusPilih)
        .order('created_at', { ascending: false })
        .limit(100);
    }
    if (r.error) return setErr('Gagal memuat komentar: ' + r.error.message);
    setErr('');
    setData(r.data || []);
  }

  useEffect(() => {
    setData(null);
    muat(f);
  }, [f]);

  async function jalan(act, id) {
    const sb = getSupabase();
    const r = await sb.rpc(act === 'setuju' ? 'approve_comment' : 'reject_comment', { p_id: Number(id) });
    if (r.error) return kabarkan('Gagal: ' + r.error.message);
    kabarkan(act === 'setuju' ? 'Komentar disetujui' : 'Komentar ditolak');
    muat(f);
  }

  return (
    <section className="rd-kotak">
      <h2>Komentar</h2>
      <div className="rd-chips">
        {FILTER_KOMEN.map((x) => (
          <button key={x.id} type="button" className={'rd-chip' + (x.id === f ? ' on' : '')} onClick={() => setF(x.id)}>
            {x.nama}
          </button>
        ))}
      </div>
      {err && <p className="rd-err">{err}</p>}
      {!data && !err && <p className="rd-kotak-kosong">Memuat komentar…</p>}
      {data && (data.length
        ? data.map((c) => {
            const judul = c.articles && c.articles.title ? c.articles.title : 'Berita #' + c.article_id;
            return (
              <article key={c.id} className="rd-baris">
                <p className="rd-baris-judul">{c.guest_name} <span className="rd-baris-meta">• {tgl(c.created_at)}</span></p>
                <p className="rd-baris-meta">Untuk: {judul}</p>
                {lihatKontak && (
                  <p className="rd-baris-meta">Email: {c.guest_email || '-'} • HP: {c.guest_phone || '-'}</p>
                )}
                <p className="rd-baris-isi">{c.body}</p>
                <div className="rd-baris-aksi">
                  {c.status !== 'disetujui' && (
                    <button type="button" className="btn-xs setuju" onClick={() => jalan('setuju', c.id)}>Setujui</button>
                  )}
                  {c.status !== 'ditolak' && (
                    <button type="button" className="btn-xs tolak" onClick={() => jalan('tolak', c.id)}>Tolak</button>
                  )}
                </div>
              </article>
            );
          })
        : <p className="rd-kotak-kosong">Tidak ada komentar di kategori ini.</p>)}
    </section>
  );
}

/* ---------- Log ---------- */

function Log() {
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    (async () => {
      const sb = getSupabase();
      if (!sb) return setErr('Koneksi ke database belum siap.');
      const r = await sb.from('audit_logs')
        .select('created_at,actor_name,actor_role,action,target_type,target_id')
        .order('created_at', { ascending: false })
        .limit(100);
      if (r.error) return setErr('Gagal memuat log: ' + r.error.message);
      setData(r.data || []);
    })();
  }, []);

  return (
    <section className="rd-kotak">
      <h2>Log Aktivitas</h2>
      {err && <p className="rd-err">{err}</p>}
      {!data && !err && <p className="rd-kotak-kosong">Memuat log…</p>}
      {data && (data.length
        ? data.map((l, i) => (
            <article key={i} className="rd-baris">
              <p className="rd-baris-judul">{l.action}</p>
              <p className="rd-baris-meta">{tgl(l.created_at)} • {l.actor_name || '-'} ({l.actor_role || '-'})</p>
              <p className="rd-baris-meta">{l.target_type || ''} #{l.target_id || '-'}</p>
            </article>
          ))
        : <p className="rd-kotak-kosong">Belum ada log.</p>)}
    </section>
  );
}

/* ---------- Pemilih isi menu ---------- */

export default function IsiRedaksi({ tab, profil, kabarkan, goTab, onProfilBaru }) {
  if (tab === 'naskah') return <Naskah profil={profil} kabarkan={kabarkan} />;
  if (tab === 'komentar') return <Komentar profil={profil} kabarkan={kabarkan} />;
  if (tab === 'log') return <Log />;
  if (tab === 'pengguna') return <AksesRedaksi profil={profil} kabarkan={kabarkan} />;
  if (tab === 'breaking') return <BreakingRedaksi kabarkan={kabarkan} />;
  if (tab === 'iklan') return <IklanRedaksi profil={profil} kabarkan={kabarkan} />;
  if (tab === 'halaman') return <HalamanLegalRedaksi profil={profil} kabarkan={kabarkan} />;
  if (tab === 'pengaturan') return <PengaturanSitus kabarkan={kabarkan} />;
  if (tab === 'kategori') return <KategoriRedaksi kabarkan={kabarkan} />;
  if (tab === 'zona') return <ZonaPinRedaksi kabarkan={kabarkan} />;
  if (tab === 'notifikasi') return <NotifikasiRedaksi profil={profil} goTab={goTab} />;
  if (tab === 'profil') return <ProfilSaya profil={profil} kabarkan={kabarkan} onProfilBaru={onProfilBaru} />;
  if (tab === 'overview') return <StatistikOverview />;
  if (tab === 'lpse') return <LpseMenu />;
  return null;
}
