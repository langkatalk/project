'use client';

// Menu kategori khusus HP: tombol Beranda, dan panel kategori saat tombol Menu Kategori diklik.

import { useState } from 'react';

export default function MenuHp({ kategori, filter, onPilih }) {
  const [buka, setBuka] = useState(false);

  const daftar = [{ nama: 'Semua', nilai: '' }]
    .concat(kategori.map((n) => ({ nama: n, nilai: n })))
    .concat([{ nama: 'Disimpan', nilai: '__simpan' }]);

  function pilih(nilai) {
    onPilih(nilai);
    setBuka(false);
  }

  return (
    <>
      <div className="menu-hp-bar">
        <button type="button" className={'menu-hp-btn' + (filter === '' ? ' on' : '')} onClick={() => onPilih('')}>
          Beranda
        </button>
        <button type="button" className={'menu-hp-btn' + (filter !== '' ? ' on' : '')} onClick={() => setBuka(true)}>
          Menu Kategori ▾
        </button>
      </div>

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
              <button
                key={p.nilai}
                type="button"
                className={filter === p.nilai ? 'on' : ''}
                onClick={() => pilih(p.nilai)}
              >
                {p.nama}
              </button>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
