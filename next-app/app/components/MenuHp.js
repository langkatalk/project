'use client';

// Di HP: ikon Beranda dan ikon Kategori di header (di sebelah pencarian). Pop-up kategori tetap sama.

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

const IKON_BERANDA = (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />
  </svg>
);
const IKON_KATEGORI = (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" />
    <rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" />
  </svg>
);

export default function MenuHp({ bagian, kategori = [], filter = '', onPilih }) {
  const [buka, setBuka] = useState(false);
  const [siap, setSiap] = useState(false);

  useEffect(() => { setSiap(true); }, []);

  if (bagian === 'beranda') {
    return (
      <button type="button" className={'hdr-ikon' + (filter === '' ? ' on' : '')} aria-label="Beranda" title="Beranda" onClick={() => onPilih('')}>
        {IKON_BERANDA}
      </button>
    );
  }

  const daftar = [{ nama: 'Semua', nilai: '' }]
    .concat(kategori.map((n) => ({ nama: n, nilai: n })))
    .concat([{ nama: 'Disimpan', nilai: '__simpan' }]);

  function pilih(nilai) {
    onPilih(nilai);
    setBuka(false);
  }

  const panel = (
    <div
      className={'menu-hp-panel' + (buka ? ' on' : '')}
      onClick={(e) => { if (e.target === e.currentTarget) setBuka(false); }}
    >
      <div className="menu-hp-kaca">
        <div className="menu-hp-atas">
          <span>Pilih kategori</span>
          <button type="button" onClick={() => setBuka(false)} aria-label="Tutup">✕</button>
        </div>
        <div className="menu-hp-grid">
          {daftar.map((p) => (
            <button key={p.nilai} type="button" className={filter === p.nilai ? 'on' : ''} onClick={() => pilih(p.nilai)}>
              {p.nama}
            </button>
          ))}
        </div>
      </div>
    </div>
  );

  return (
    <>
      <button type="button" className={'hdr-ikon' + (filter !== '' ? ' on' : '')} aria-label="Menu kategori" title="Kategori" onClick={() => setBuka(true)}>
        {IKON_KATEGORI}
      </button>
      {siap && createPortal(panel, document.body)}
    </>
  );
}
