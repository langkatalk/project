// Zona PIN di beranda (sisi server, supaya langsung tampil)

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

export default function ZonaPin({ pin, artikel }) {
  if (!pin || !pin.length) return null;
  return (
    <section className="zona-pin" aria-label="Zona PIN">
      <div className="pc-grid">
        {pin.map((p) => (
          <Kartu key={p.kunci} p={p} a={artikel[p.kunci] || null} />
        ))}
      </div>
    </section>
  );
}
