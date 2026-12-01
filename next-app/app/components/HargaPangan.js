// Tulisan berjalan dan isi kartu harga sembako (sisi server)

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
    <div className="hg-ticker" aria-label="Harga sembako Sumatera Utara">
      <div className="hg-label">HARGA SEMBAKO SUMUT</div>
      <div className="hg-lintasan">
        <div className="hg-jalur">
          {dua.map((x, i) => {
            const s = selisih(x.harga, x.harga_sebelumnya);
            return (
              <a key={i} className="hg-item" href="#zonaPin">
                {x.komoditas} <b>{rupiah(x.harga)}</b>/{x.satuan} <em className={'hg-' + s.arah}>{s.teks}</em>
              </a>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// Isi ringkas untuk kartu PIN (tampil di grid)
export function RingkasHarga({ items, tanggal, gambar }) {
  const tiga = (items || []).filter((x) => x.harga).slice(0, 3);
  return (
    <>
        <div className="pk-gambar pk-gambar-harga" style={gambar ? { backgroundImage: "url('" + gambar + "')", backgroundSize: 'cover', backgroundPosition: 'center' } : undefined}>
        <span className="pk-badge">PIN OLEH REDAKSI</span>
        {!gambar && <span className="pk-harga-ikon" aria-hidden="true">Rp</span>}
      </div>
      <div className="pk-teks">
        <p className="pk-label">HARGA SEMBAKO SUMUT</p>
        <div className="pk-mini">
          {tiga.map((x) => (
            <span key={x.variant_id}>
              <span>{x.komoditas}</span>
              <b>{rupiah(x.harga)}</b>
            </span>
          ))}
        </div>
        <p className="pk-sub">{tanggal ? 'Per ' + tgl(tanggal) + '. ' : ''}Klik untuk lihat semua</p>
      </div>
    </>
  );
}

// Isi pop-up: semua komoditas
export function DetailHarga({ items, tanggal }) {
  const urut = (items || []).filter((x) => x.harga);
  return (
    <div className="pk-detail">
      <p className="pk-detail-label">HARGA SEMBAKO SUMUT</p>
      <h2 className="pk-detail-judul">Rata-rata harga provinsi</h2>
      {tanggal && <p>Per {tgl(tanggal)}</p>}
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
