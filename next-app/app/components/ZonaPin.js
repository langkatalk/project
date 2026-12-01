// Zona PIN di beranda. Kartu seragam, bisa dibuka lewat pop-up kaca.

import { tertinggi, kondisi, LABEL } from '../../lib/siaga';
import PinKlik from './PinKlik';
import { RingkasHarga, DetailHarga } from './HargaPangan';

function IkonCuaca({ jenis }) {
  if (jenis === 'matahari') {
    return (
      <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
        <circle cx="12" cy="12" r="4.5" fill="#FFB020" />
        <g stroke="#FFB020" strokeWidth="2" strokeLinecap="round">
          <line x1="12" y1="2.5" x2="12" y2="4.5" />
          <line x1="12" y1="19.5" x2="12" y2="21.5" />
          <line x1="2.5" y1="12" x2="4.5" y2="12" />
          <line x1="19.5" y1="12" x2="21.5" y2="12" />
          <line x1="5.2" y1="5.2" x2="6.6" y2="6.6" />
          <line x1="17.4" y1="17.4" x2="18.8" y2="18.8" />
          <line x1="5.2" y1="18.8" x2="6.6" y2="17.4" />
          <line x1="17.4" y1="6.6" x2="18.8" y2="5.2" />
        </g>
      </svg>
    );
  }
  const awan = 'M7 16a4 4 0 0 1 .4-8 5.5 5.5 0 0 1 10.4 1.6A3.4 3.4 0 0 1 18 16H7z';
  if (jenis === 'awan') {
    return (
      <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
        <path d={awan} fill="#FFFFFF" stroke="#5E6F99" strokeWidth="1.5" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
      <path d={awan} fill="#C9D3E8" stroke="#5E6F99" strokeWidth="1.5" strokeLinejoin="round" />
      <g stroke="#2D5CF0" strokeWidth="1.8" strokeLinecap="round">
        <line x1="8" y1="18.5" x2="7.2" y2="21" />
        <line x1="12" y1="18.5" x2="11.2" y2="21" />
        <line x1="16" y1="18.5" x2="15.2" y2="21" />
      </g>
    </svg>
  );
}

function jenisIkon(k) {
  if (k === 'cerah') return 'matahari';
  if (k === 'berawan') return 'awan';
  return 'hujan';
}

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
              <div className="pk-gambar pk-gambar-cuaca" style={p.gambar_url ? { backgroundImage: "url('" + p.gambar_url + "')" } : undefined}>
                <span className="pk-ikon-cuaca" aria-hidden="true">
                  <IkonCuaca jenis={jenisIkon(k)} />
                </span>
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
          ringkas={<RingkasHarga items={harga.items} tanggal={harga.tanggal} gambar={p.gambar_url} />}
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
