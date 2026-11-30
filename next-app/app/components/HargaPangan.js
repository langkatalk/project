// Tulisan berjalan dan kartu harga pangan (sisi server)

import '../styles/harga.css';

function rupiah(n) {
  return n == null ? '–' : 'Rp ' + Number(n).toLocaleString('id-ID');
}

function tgl(d) {
  return new Date(d + 'T00:00:00Z').toLocaleDateString('id-ID', {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
  });
}

function selisih(h, lalu) {
  if (!h || !lalu) return { arah: 'flat', teks: '—' };
  const p = ((h - lalu) / lalu) * 100;
  if (Math.abs(p) < 0.005) return { arah: 'flat', teks: '0%' };
  return {
    arah: p > 0 ? 'up' : 'down',
    teks: (p > 0 ? '▲ ' : '▼ ') + Math.abs(p).toFixed(2).replace('.', ',') + '%',
  };
}

export function TickerHarga({ items }) {
  const urut = (items || []).filter((x) => x.harga);
  if (!urut.length) return null;
  const dua = [...urut, ...urut];
  return (
    <div className="hg-ticker" aria-label="Harga pangan terbaru Sumatera Utara">
      <div className="hg-label">HARGA SUMUT</div>
      <div className="hg-lintasan">
        <div className="hg-jalur">
          {dua.map((x, i) => {
            const s = selisih(x.harga, x.harga_sebelumnya);
            return (
              <span key={i} className="hg-item">
                {x.komoditas} <b>{rupiah(x.harga)}</b>/{x.satuan} <em className={'hg-' + s.arah}>{s.teks}</em>
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function KartuHarga({ items, tanggal }) {
  const urut = (items || []).filter((x) => x.harga);
  if (!urut.length) return null;
  return (
    <div className="pc-card pc-pin pin-besar hg-kartu">
      <div className="hg-kartu-atas">
        <span className="pin-badge">PIN OLEH REDAKSI</span>
        <p className="pc-label">HARGA PANGAN SUMUT</p>
        <p className="pc-sub">
          Rata-rata harga tingkat provinsi{tanggal ? ' per ' + tgl(tanggal) : ''}
        </p>
      </div>

      <div className="hg-daftar">
        {urut.map((x) => {
          const s = selisih(x.harga, x.harga_sebelumnya);
          return (
            <div key={x.variant_id} className="hg-baris">
              <span>{x.komoditas}</span>
              <span>
                <b>{rupiah(x.harga)}</b>/{x.satuan} <em className={'hg-' + s.arah}>{s.teks}</em>
              </span>
            </div>
          );
        })}
      </div>

      <div className="hg-edukasi">
        <p>
          Ini rata-rata harga tingkat provinsi. Untuk melihat harga per kabupaten dan kota,
          serta data lengkap lainnya, buka langsung sumber resminya.
        </p>
        <a className="hg-tombol" href="https://sp2kp.kemendag.go.id/" target="_blank" rel="noopener">
          Buka SP2KP Kemendag
        </a>
      </div>
    </div>
  );
}
