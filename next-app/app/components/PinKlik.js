'use client';

import '../styles/pin-klik.css';
import { useEffect, useState } from 'react';

export default function PinKlik({ judul, kelas = '', ringkas, detail }) {
  const [buka, setBuka] = useState(false);

  useEffect(() => {
    if (!buka) return;
    function tutupDenganEsc(e) {
      if (e.key === 'Escape') setBuka(false);
    }
    document.addEventListener('keydown', tutupDenganEsc);
    return () => document.removeEventListener('keydown', tutupDenganEsc);
  }, [buka]);

  return (
    <>
      <button type="button" className={'pk-kartu ' + kelas} onClick={() => setBuka(true)}
        aria-label={'Buka ' + judul}>
        {ringkas}
      </button>

      {buka && (
        <div className="pk-latar" role="dialog" aria-modal="true" aria-label={judul}
          onClick={(e) => { if (e.target === e.currentTarget) setBuka(false); }}>
          <div className="pk-kaca">
            <button type="button" className="pk-tutup" onClick={() => setBuka(false)} aria-label="Tutup">✕</button>
            {detail}
          </div>
        </div>
      )}
    </>
  );
}
