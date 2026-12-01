import { getSiaga, tertinggi, kondisi, LABEL } from '../../lib/siaga';
import IlustrasiCuaca from '../components/IlustrasiCuaca';
import BagiTombol from '../components/BagiTombol';

export const revalidate = 300;

export const metadata = {
  title: 'Pantau Cuaca Langkat | Langkatalk',
  description: 'Prakiraan cuaca dan peringatan dini per kecamatan di Kabupaten Langkat, bersumber dari BMKG.',
  alternates: { canonical: 'https://langkatalk.my.id/pantau-cuaca' },
  openGraph: {
    title: 'Pantau Cuaca Langkat | Langkatalk',
    description: 'Prakiraan cuaca dan peringatan dini per kecamatan di Kabupaten Langkat, bersumber dari BMKG.',
    url: 'https://langkatalk.my.id/pantau-cuaca',
    type: 'website',
    images: [{ url: 'https://langkatalk.my.id/supabase/storage/v1/object/public/pin-kartu/cuaca.webp', width: 1200, height: 630 }],
  },
  twitter: { card: 'summary_large_image', images: ['https://langkatalk.my.id/supabase/storage/v1/object/public/pin-kartu/cuaca.webp'] },
};

function waktuWib(iso) {
  return new Date(iso).toLocaleString('id-ID', {
    day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta',
  }) + ' WIB';
}

function KecamatanCard({ x }) {
  const c = x.cuaca;
  const suhu = c && c.suhu != null ? c.suhu + '°C' : '–';
  const desk = c && c.cuaca ? c.cuaca : 'Data belum tersedia';
  return (
    <article className={'pc-kec pc-' + x.status}>
      <div className="pc-kec-atas">
        <h3>{x.nama}</h3>
        <span className="pc-pil">{LABEL[x.status]}</span>
      </div>
      <div className="pc-kec-cuaca">
        {c && c.ikon && <img src={c.ikon} alt="" width={40} height={40} loading="lazy" />}
        <div>
          <p className="pc-suhu">{suhu}</p>
          <p className="pc-desk">{desk}</p>
        </div>
      </div>
      {x.peringatan && x.peringatan.length > 0 && (
        <p className="pc-kec-peringatan">{x.peringatan[0].judul}</p>
      )}
    </article>
  );
}

export default async function Halaman() {
  const d = await getSiaga();

  if (!d) {
    return (
      <div className="pc-halaman">
        <header className="pc-header"><a className="pc-kembali" href="/">← Langkatalk</a></header>
        <main className="pc-wrap">
          <section className="pc-kaca"><p>Data BMKG belum bisa dimuat. Coba lagi sebentar lagi.</p></section>
        </main>
      </div>
    );
  }

  const t = tertinggi(d.kecamatan);
  const k = kondisi(d);
  const terdampak = d.kecamatan.filter((x) => x.status !== 'biru').length;
  const sub = terdampak
    ? terdampak + ' kecamatan terdampak peringatan dini'
    : 'Tidak ada peringatan dini untuk Kabupaten Langkat';

  return (
    <div className="pc-halaman">
      <header className="pc-header"><a className="pc-kembali" href="/">← Langkatalk</a></header>

      <main className="pc-wrap">
        <section className="pc-kaca pc-hero">
          <div className="pc-hero-ikon"><IlustrasiCuaca k={k} /></div>
          <div>
            <p className="pc-label">PANTAU CUACA LANGKAT</p>
            <h1>{LABEL[t]}</h1>
            <p className="pc-sub">{sub}</p>
          </div>
          <div className="pc-jam">
            <p>Diperbarui {waktuWib(d.diperbarui)}</p>
          </div>
        </section>

        <div className="pc-grid">
          {d.kecamatan.map((x) => <KecamatanCard key={x.nama} x={x} />)}
        </div>

        <section className="pc-kaca pc-disklaimer">
          <p><strong>Sumber data:</strong> Badan Meteorologi, Klimatologi, dan Geofisika (BMKG). Prakiraan cuaca dan peringatan dini ditampilkan sebagaimana diterbitkan BMKG, diperbarui mengikuti jadwal sumbernya.</p>
          <p><strong>Batasan tanggung jawab:</strong> Langkatalk bukan penyedia data cuaca dan tidak menjamin ketepatan, kelengkapan, atau ketepatan waktu informasi ini. Langkatalk tidak bertanggung jawab atas kerugian atau dampak yang timbul dari penggunaan informasi di halaman ini.</p>
          <p><strong>Untuk keselamatan:</strong> rujuk langsung ke BMKG (bmkg.go.id) dan BPBD setempat untuk keputusan yang menyangkut keselamatan.</p>
          <BagiTombol judul="Pantau Cuaca Langkat" />
        </section>
      </main>
    </div>
  );
}
