'use client';

import '../styles/overview.css';
import { useEffect, useState } from 'react';
import { getSupabase } from '../../lib/supabase';

const HARI = { hari: 1, harian: 1, mingguan: 7, bulanan: 30, tahunan: 365 };
const KETERANGAN = { harian: '30 hari terakhir', mingguan: '12 minggu terakhir', bulanan: '12 bulan terakhir', tahunan: '5 tahun terakhir' };

const JUDUL = {
  kunjungan: 'Kunjungan',
  unik: 'Pengunjung unik',
  baca_artikel: 'Baca artikel',
  suka: 'Suka',
  komentar: 'Komentar',
  bagi: 'Bagikan',
  klik_breaking: 'Klik breaking',
  klik_iklan: 'Klik iklan',
  klik_kartu_feed: 'Klik kartu feed',
  klik_pin: 'Klik kartu PIN',
};

const JENIS_KEJADIAN = {
  kunjungan: ['kunjungan'],
  unik: ['kunjungan'],
  baca_artikel: ['baca_artikel'],
  bagi: ['bagi'],
  klik_breaking: ['klik_breaking'],
  klik_iklan: ['klik_iklan'],
  klik_kartu_feed: ['klik_kartu_feed'],
  klik_pin: ['klik_pin', 'klik_tujuan_pin'],
};

function waktuJkt(iso) {
  if (!iso) return '-';
  return new Date(iso).toLocaleString('id-ID', {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta',
  });
}

export default function DetailKartu({ kind, mode = 'harian', dari: dariProp, onTutup }) {
  const [baris, setBaris] = useState(null);
  const [pesan, setPesan] = useState('');

  useEffect(() => {
    const esc = (e) => { if (e.key === 'Escape') onTutup(); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onTutup]);

  useEffect(() => {
    const sb = getSupabase();
    if (!sb) { setPesan('Koneksi belum siap.'); return; }
    let batal = false;
    const dari = dariProp || new Date(Date.now() - (HARI[mode] || 1) * 86400000).toISOString();

    (async () => {
      let out = [];

      if (kind === 'suka') {
        const l = await sb.from('likes').select('article_id').gte('created_at', dari).limit(50000);
        if (l.error) return setPesan('Belum bisa dimuat: ' + l.error.message);
        const hitung = {};
        (l.data || []).forEach((x) => { hitung[x.article_id] = (hitung[x.article_id] || 0) + 1; });
        const ids = Object.keys(hitung).map(Number);
        const judul = {};
        if (ids.length) {
          const a = await sb.from('articles').select('id,title').in('id', ids);
          (a.data || []).forEach((x) => { judul[x.id] = x.title; });
        }
        out = ids
          .map((id) => ({ label: judul[id] || 'Berita #' + id, jumlah: hitung[id], sub: 'Jumlah suka' }))
          .sort((a, b) => b.jumlah - a.jumlah);

      } else if (kind === 'komentar') {
        const c = await sb.from('comments')
          .select('article_id,guest_name,body,status,created_at')
          .gte('created_at', dari).order('created_at', { ascending: false }).limit(200);
        if (c.error) return setPesan('Belum bisa dimuat: ' + c.error.message);
        const ids = [...new Set((c.data || []).map((x) => x.article_id))];
        const judul = {};
        if (ids.length) {
          const a = await sb.from('articles').select('id,title').in('id', ids);
          (a.data || []).forEach((x) => { judul[x.id] = x.title; });
        }
        out = (c.data || []).map((x) => ({
          label: x.guest_name + ': ' + x.body,
          jumlah: null,
          sub: 'Di berita: ' + (judul[x.article_id] || '#' + x.article_id) + ' • ' +
            (x.status === 'disetujui' ? 'Tampil' : x.status === 'ditolak' ? 'Disembunyikan' : 'Menunggu') +
            ' • ' + waktuJkt(x.created_at),
        }));

      } else {
        const jenis = JENIS_KEJADIAN[kind] || [kind];
        const k = await sb.from('kejadian').select('target,perangkat,waktu')
          .in('jenis', jenis).gte('waktu', dari).limit(50000);
        if (k.error) return setPesan('Belum bisa dimuat: ' + k.error.message);

        if (kind === 'unik') {
          const per = {};
          (k.data || []).forEach((r) => { if (r.perangkat) per[r.perangkat] = (per[r.perangkat] || 0) + 1; });
          out = Object.entries(per)
            .map(([p, n]) => ({ label: 'Perangkat ' + p.slice(0, 8) + '…', jumlah: n, sub: 'Jumlah kunjungan' }))
            .sort((a, b) => b.jumlah - a.jumlah);
        } else {
          const hitung = {};
          (k.data || []).forEach((r) => { const t = r.target || '(tanpa halaman)'; hitung[t] = (hitung[t] || 0) + 1; });
          out = Object.entries(hitung)
            .map(([t, n]) => ({ label: t, jumlah: n, sub: 'Jumlah' }))
            .sort((a, b) => b.jumlah - a.jumlah);
        }
      }

      if (!batal) setBaris(out.slice(0, 200));
    })();

    return () => { batal = true; };
  }, [kind, mode, dariProp]);

  return (
    <div className="bi-latar" role="dialog" aria-modal="true" aria-label={JUDUL[kind]}
      onClick={(e) => { if (e.target === e.currentTarget) onTutup(); }}>
      <div className="bi-kaca" style={{ maxWidth: 680 }}>
        <div className="bi-atas">
          <h2>{JUDUL[kind] || kind} ({KETERANGAN[mode] || mode})</h2>
          <button type="button" className="bi-tutup" onClick={onTutup} aria-label="Tutup">✕</button>
        </div>

        {pesan && <p className="ov-err">{pesan}</p>}
        {!baris && !pesan && <p className="ov-muat">Memuat…</p>}
        {baris && baris.length === 0 && <p className="ov-muat">Belum ada data pada periode ini.</p>}

        {baris && baris.map((b, i) => (
          <div key={i} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '10px 0', borderBottom: '1px solid #EEEAFB' }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 14, color: '#161133', wordBreak: 'break-word' }}>{b.label}</div>
              {b.sub && <div style={{ fontSize: 12, color: '#6b6890' }}>{b.sub}</div>}
            </div>
            {b.jumlah != null && <b style={{ color: '#5A2FCF', whiteSpace: 'nowrap' }}>{b.jumlah}</b>}
          </div>
        ))}
      </div>
    </div>
  );
}
