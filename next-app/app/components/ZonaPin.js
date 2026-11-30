// Zona PIN di beranda (sisi server, supaya langsung tampil)

import { tertinggi, kondisi, LABEL } from '../../lib/siaga';
import IlustrasiCuaca from './IlustrasiCuaca';
import { KartuHarga } from './HargaPangan';

function KartuCuaca({ siaga }) {
  const t = tertinggi(siaga.kecamatan);
  const k = kondisi(siaga);
  const pertama = siaga.kecamatan.find((x) => x.peringatan && x.peringatan.length);
  const sub = pertama ? pertama.peringatan[0].judul : 'Tidak ada peringatan dini untuk Kabupaten Langkat';

  return (
    <a className={'pc-card pc-pin pc-cuaca pc-' + t} href="/pantau-cuaca">
      <div className="pin-gambar pc-gambar">
        <IlustrasiCuaca k={k} />
        <span className="pin-badge">PIN OLEH REDAKSI</span>
      </div>
      <div className="pin-teks">
        <p className="pc-label">PANTAU CUACA LANGKAT</p>
        <h3 className="pin-judul pc-status">{LABEL[t]}</h3>
        <p className="pc-sub">{sub}</p>
      </div>
    </a>
  );
}

function Kartu({ p, a }) {
  const tujuan = p.tujuan || (a ? '/baca/' + encodeURIComponent(a.slug || a.id) : '#');
  const gambar = p.gambar_url || (a && a.cover_url) || '';
  const judul = p.judul || (a ? a.title : p.kunci);
  const deskripsi = p.deskripsi || (a && a.description) || '';
  const ukuran = p.ukuran || 'sedang';

  return (
    <a className={'pc-card pc-pin pin-' + ukuran} href={tujuan}>
      <div className="pin-gambar">
        {gambar
          ? <img src={gambar} alt={judul} loading="lazy" decoding="async" />
          : <span className="pin-kosong" aria-hidden="true">{String(judul).charAt(0)}</span>}
        <span className="pin-badge">PIN OLEH REDAKSI</span>
      </div>
      <div className="pin-teks">
        <p className="pc-label">{judul}</p>
        {a && <h3 className="pin-judul">{a.title}</h3>}
        {deskripsi && <p className="pc-sub">{deskripsi}</p>}
      </div>
    </a>
  );
}

// Memakai kelas lk-zona-pin dari siaga.css (grid 1, 2, dan 3 kolom sesuai layar)
export default function ZonaPin({ pin, artikel, siaga, harga }) {
  if (!pin || !pin.length) return null;
  return (
    <div id="zonaPin" className="lk-zona-pin" aria-label="Zona PIN">
      {pin.map((p) => {
        if (p.kunci === 'cuaca') return siaga ? <KartuCuaca key={p.kunci} siaga={siaga} /> : null;
        if (p.kunci === 'harga') {
          return harga && harga.items.length
            ? <KartuHarga key={p.kunci} items={harga.items} tanggal={harga.tanggal} />
            : null;
        }
        return <Kartu key={p.kunci} p={p} a={artikel[p.kunci] || null} />;
      })}
    </div>
  );
}
