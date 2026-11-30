// Zona PIN di beranda. Setiap kartu seragam dan bisa dibuka lewat pop-up.

import { tertinggi, kondisi, LABEL } from '../../lib/siaga';
import IlustrasiCuaca from './IlustrasiCuaca';
import PinKlik from './PinKlik';
import { RingkasHarga, DetailHarga } from './HargaPangan';

export default function ZonaPin({ pin, artikel, siaga, harga }) {
  if (!pin || !pin.length) return null;

  const kartu = [];

  pin.forEach((p) => {
    if (p.kunci === 'cuaca') {
      if (!siaga) return;
      const t = tertinggi(siaga.kecamatan);
      const k = kondisi(siaga);
      const pertama = siaga.kecamatan.find((x) => x.peringatan && x.peringatan.length);
      const sub = pertama ? pertama.peringatan[0].judul : 'Tidak ada peringatan dini untuk Kabupaten Langkat';
      kartu.push(
        <PinKlik
          key="cuaca"
          judul="Pantau Cuaca Langkat"
          kelas={'pk-' + t}
          ringkas={
            <>
              <div className="pk-gambar">
                <IlustrasiCuaca k={k} />
                <span className="pk-badge">PIN OLEH REDAKSI</span>
              </div>
              <div className="pk-teks">
                <p className="pk-label">PANTAU CUACA LANGKAT</p>
                <h3 className="pk-judul">{LABEL[t]}</h3>
                <p className="pk-sub">{sub}</p>
              </div>
            </>
          }
          detail={
            <div className="pk-detail">
              <p className="pk-detail-label">PANTAU CUACA LANGKAT</p>
              <h2 className="pk-detail-judul">{LABEL[t]}</h2>
              <p>{sub}</p>
              <p>Prakiraan per kecamatan tersedia di halaman Pantau Cuaca.</p>
              <a className="pk-tombol" href="/pantau-cuaca">Buka Pantau Cuaca</a>
            </div>
          }
        />,
      );
      return;
    }

    if (p.kunci === 'harga') {
      if (!harga || !harga.items.length) return;
      kartu.push(
        <PinKlik
          key="harga"
          judul="Harga Sembako Sumut"
          kelas="pk-hijau"
          ringkas={<RingkasHarga items={harga.items} tanggal={harga.tanggal} />}
          detail={<DetailHarga items={harga.items} tanggal={harga.tanggal} />}
        />,
      );
      return;
    }

    const a = artikel[p.kunci] || null;
    const tujuan = p.tujuan || (a ? '/baca/' + encodeURIComponent(a.slug || a.id) : '#');
    const gambar = p.gambar_url || (a && a.cover_url) || '';
    const judul = p.judul || (a ? a.title : p.kunci);
    const deskripsi = p.deskripsi || (a && a.description) || '';

    kartu.push(
      <PinKlik
        key={p.kunci}
        judul={judul}
        kelas="pk-biru"
        ringkas={
          <>
            <div className="pk-gambar">
              {gambar
                ? <img src={gambar} alt={judul} loading="lazy" decoding="async" />
                : <span className="pk-kosong" aria-hidden="true">{String(judul).charAt(0)}</span>}
              <span className="pk-badge">PIN OLEH REDAKSI</span>
            </div>
            <div className="pk-teks">
              <p className="pk-label">PIN</p>
              <h3 className="pk-judul">{judul}</h3>
              {deskripsi && <p className="pk-sub">{deskripsi}</p>}
            </div>
          </>
        }
        detail={
          <div className="pk-detail">
            <p className="pk-detail-label">PIN OLEH REDAKSI</p>
            <h2 className="pk-detail-judul">{judul}</h2>
            {deskripsi && <p>{deskripsi}</p>}
            <a className="pk-tombol" href={tujuan}>Buka</a>
          </div>
        }
      />,
    );
  });

  return (
    <div id="zonaPin" className="lk-zona-pin" aria-label="Zona PIN">
      {kartu}
    </div>
  );
}
