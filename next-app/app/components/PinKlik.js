'use client';

import '../styles/pin-klik.css';
import { useEffect, useState } from 'react';
import { getSupabase } from '../../lib/supabase';

// Catat klik kartu PIN ke tabel kejadian (dihitung di Overview)
function catatKlikPin(judul) {
  try {
    const sb = getSupabase();
    if (!sb) return;
    let perangkat = localStorage.getItem('lk_device_id');
    if (!perangkat) {
      perangkat = (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36));
      localStorage.setItem('lk_device_id', perangkat);
    }
    sb.from('kejadian').insert({
      jenis: 'klik_pin',
      target: String(judul || '').slice(0, 200),
      perangkat,
    }).then(() => {}, () => {});
  } catch (e) {}
}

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

  function bukaKartu() {
    catatKlikPin(judul);
    setBuka(true);
  }

  return (
    <>
      <button type="button" className={'pk-kartu ' + kelas} onClick={bukaKartu}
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
