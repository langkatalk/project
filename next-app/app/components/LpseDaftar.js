'use client';

// Daftar paket LPSE: 10 per halaman, pencarian, paginasi kaca, dan geser halaman di HP.

import { useEffect, useRef, useState } from 'react';
import { getSupabase } from '../../lib/supabase';

const PER_HALAMAN = 10;
const URUTAN_TAB = ['Pengumuman', 'Peserta', 'Hasil Evaluasi', 'Pemenang', 'Pemenang Berkontrak'];
const DOKUMEN = /\.(pdf|xlsx?|docx?|zip|rar)$/i;
const JARAK_GESER = 60;

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}

// Kata pencarian dibersihkan supaya aman dipakai di filter database
function bersihCari(s) {
  return String(s || '').replace(/[(),*%_\\]/g, ' ').replace(/\s+/g, ' ').trim();
}

function tabHtml(h) {
  return URUTAN_TAB.map((nama) => {
    const t = h && h[nama];
    if (!t || t.error) return '';
    const baris = (t.baris || []).map((b) =>
      '<tr>' + b.map((c) => '<td>' + esc(c) + '</td>').join('') + '</tr>'
    ).join('');
    const file = (t.tautan || [])
      .filter((a) => DOKUMEN.test(a.teks) || DOKUMEN.test(a.href))
      .map((a) => '<li><a href="' + esc(a.href) + '" target="_blank" rel="noopener">' + esc(a.teks) + '</a></li>')
      .join('');
    return '<h4 class="pb-sub">' + esc(nama) + '</h4>' +
      (baris ? '<div class="pb-tabel-wrap"><table class="pb-tabel"><tbody>' + baris + '</tbody></table></div>' : '') +
      (file ? '<ul>' + file + '</ul>' : '');
  }).join('');
}

function IkonPanah({ arah }) {
  const d = arah === 'kiri' ? 'M15 18l-6-6 6-6' : 'M9 18l6-6-6-6';
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.4"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

export default function LpseDaftar() {
  const [q, setQ] = useState('');
  const [kueri, setKueri] = useState('');
  const [hal, setHal] = useState(0);
  const [data, setData] = useState(null);
  const [total, setTotal] = useState(0);
  const [err, setErr] = useState('');
  const [arah, setArah] = useState('');
  const [geser, setGeser] = useState(0);
  const [detail, setDetail] = useState({});
  const sentuhRef = useRef(null);
  const geserRef = useRef(0);

  const totalHal = Math.max(1, Math.ceil(total / PER_HALAMAN));

  // Pencarian ditunda sedikit supaya tidak mengirim permintaan setiap huruf
  useEffect(() => {
    const t = setTimeout(() => { setKueri(bersihCari(q)); setHal(0); }, 300);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    let batal = false;
    (async () => {
      const sb = getSupabase();
      if (!sb) { setErr('Koneksi ke database belum siap.'); return; }
      let b = sb.from('lpse_paket').select('kode,jenis,nama_tampil,tahap,satuan_kerja,kartu', { count: 'exact' });
      if (kueri) {
        b = b.or(['kode', 'nama_tampil', 'satuan_kerja', 'tahap']
          .map((k) => k + '.ilike.%' + kueri + '%').join(','));
      }
      const r = await b.order('kode').range(hal * PER_HALAMAN, hal * PER_HALAMAN + PER_HALAMAN - 1);
      if (batal) return;
      if (r.error) { setErr('Data LPSE belum bisa dimuat. Coba lagi sebentar lagi.'); return; }
      setErr('');
      setData(r.data || []);
      setTotal(r.count || 0);
    })();
    return () => { batal = true; };
  }, [kueri, hal]);

  function pindah(ke) {
    if (ke < 0 || ke >= totalHal || ke === hal) return;
    setArah(ke > hal ? 'kanan' : 'kiri');
    setHal(ke);
    setDetail({});
  }

  // Geser jari di HP untuk pindah halaman
  function mulaiSentuh(e) {
    const t = e.touches[0];
    sentuhRef.current = { x: t.clientX, y: t.clientY, dihitung: false, mendatar: false };
    geserRef.current = 0;
  }

  function gerakSentuh(e) {
    const s = sentuhRef.current;
    if (!s) return;
    const t = e.touches[0];
    const dx = t.clientX - s.x;
    const dy = t.clientY - s.y;
    if (!s.dihitung) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      s.dihitung = true;
      s.mendatar = Math.abs(dx) > Math.abs(dy);
    }
    if (!s.mendatar) return;
    const hasil = Math.max(-90, Math.min(90, dx * 0.5));
    geserRef.current = hasil;
    setGeser(hasil);
  }

  function lepasSentuh() {
    const s = sentuhRef.current;
    sentuhRef.current = null;
    const dx = geserRef.current;
    geserRef.current = 0;
    setGeser(0);
    if (!s || !s.mendatar) return;
    if (dx < -JARAK_GESER && hal < totalHal - 1) pindah(hal + 1);
    else if (dx > JARAK_GESER && hal > 0) pindah(hal - 1);
  }

  async function bukaPaket(e, kode) {
    if (!e.currentTarget.open || detail[kode]) return;
    setDetail((d) => ({ ...d, [kode]: 'memuat' }));
    const sb = getSupabase();
    const r = await sb.from('lpse_paket').select('halaman').eq('kode', kode).maybeSingle();
    const isi = r.error || !r.data ? 'gagal' : tabHtml(r.data.halaman);
    setDetail((d) => ({ ...d, [kode]: isi }));
  }

  return (
    <div>
      <h2 className="pb-h">Paket LPSE Kabupaten Langkat (sudah selesai)</h2>
      <p className="pb-penjelasan">
        Data di bawah ini disalin dari halaman LPSE, sama seperti yang tampil di sana.
        Sumber: <a href="https://spse.inaproc.id/langkatkab" target="_blank" rel="noopener">spse.inaproc.id/langkatkab</a>
      </p>

      <input type="search" className="lp-cari" placeholder="Cari nama paket, kode, satuan kerja, atau tahap"
        value={q} onChange={(e) => setQ(e.target.value)} aria-label="Cari paket LPSE" />

      <p className="pb-diperbarui">{total.toLocaleString('id-ID')} paket</p>

      {err && <p className="pb-penjelasan">{err}</p>}
      {!data && !err && <p className="pb-penjelasan">Memuat paket…</p>}

      {data && (
        <div className="lp-kotak"
          onTouchStart={mulaiSentuh} onTouchMove={gerakSentuh} onTouchEnd={lepasSentuh} onTouchCancel={lepasSentuh}>
          <div key={hal + '|' + kueri}
            className={'lp-list ' + (arah === 'kanan' ? 'lp-dari-kanan' : arah === 'kiri' ? 'lp-dari-kiri' : '')}
            style={{ transform: 'translateX(' + geser + 'px)' }}>
            {data.length === 0 && <p className="pb-penjelasan">Tidak ada paket yang cocok.</p>}
            {data.map((r) => (
              <details key={r.kode} className="lpse-item" onToggle={(e) => bukaPaket(e, r.kode)}>
                <summary>
                  <b>{r.nama_tampil}</b>
                  <div className="lp-meta">
                    <span className="lp-badge">{r.jenis === 'nontender' ? 'Non Tender' : 'Tender'}</span>
                    <span>{r.kartu && r.kartu.metode ? r.kartu.metode : 'Metode belum diisi'}</span>
                  </div>
                  <div className="lp-meta">
                    <span>
                      {r.kartu && r.kartu.hps
                        ? 'HPS ' + r.kartu.hps
                        : r.kartu && r.kartu.pagu
                          ? 'Pagu ' + r.kartu.pagu + ' (HPS belum diisi)'
                          : 'HPS belum diisi'}
                    </span>
                  </div>
                </summary>
                <div className="lpse-isi">
                  {!detail[r.kode] && 'Buka untuk melihat detail.'}
                  {detail[r.kode] === 'memuat' && 'Memuat…'}
                  {detail[r.kode] === 'gagal' && 'Data belum bisa dimuat.'}
                  {detail[r.kode] && detail[r.kode] !== 'memuat' && detail[r.kode] !== 'gagal' && (
                    <div dangerouslySetInnerHTML={{ __html: detail[r.kode] }} />
                  )}
                </div>
              </details>
            ))}
          </div>
        </div>
      )}

      <nav className="lp-pagi" aria-label="Halaman paket LPSE">
        <button type="button" className="lp-glass" onClick={() => pindah(hal - 1)} disabled={hal === 0}
          aria-label="Halaman sebelumnya">
          <IkonPanah arah="kiri" />
        </button>
        <span className="lp-info">Halaman {hal + 1} dari {totalHal}</span>
        <button type="button" className="lp-glass" onClick={() => pindah(hal + 1)} disabled={hal >= totalHal - 1}
          aria-label="Halaman berikutnya">
          <IkonPanah arah="kanan" />
        </button>
      </nav>
      <p className="lp-hint">Geser kiri atau kanan untuk pindah halaman</p>
    </div>
  );
}
