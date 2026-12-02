'use client';

import { useState } from 'react';
import { getSupabase } from '../../lib/supabase';

// Kode yang ditempel di Console browser. Hanya membaca halaman yang sedang terbuka.
const KODE_CONSOLE = `(() => {
  const t = (el) => (el ? el.innerText.replace(/\\s+/g, ' ').trim() : '');
  const data = {};
  const daftar = [];
  document.querySelectorAll('table').forEach((tb) => {
    let header = null;
    tb.querySelectorAll('tr').forEach((tr) => {
      const cells = Array.from(tr.children).filter((c) => c.tagName === 'TH' || c.tagName === 'TD');
      if (!cells.length) return;
      const teks = cells.map(t);
      if (teks.some((x) => /^(Nama Pemenang|Nama Peserta|Nama Penyedia|Nama Penawar)$/i.test(x))) {
        header = teks;
        return;
      }
      if (header && cells.length === header.length) {
        const o = {};
        cells.forEach((c, i) => { o[header[i] || 'kolom' + i] = teks[i]; });
        daftar.push(o);
        return;
      }
      if (cells.length === 2) data[teks[0]] = teks[1];
    });
  });
  const hasil = {
    tab: t(document.querySelector('.nav-tabs .nav-link.active')),
    url: location.href,
    data,
    daftar,
  };
  const teks = JSON.stringify(hasil);
  console.log(teks);
  navigator.clipboard.writeText(teks).then(
    () => console.log('TERSALIN - tempel di menu LPSE'),
    () => console.log('Gagal menyalin otomatis. Salin teks JSON di atas secara manual.'),
  );
})();`;
  const hasil = {
    tab: t(document.querySelector('.nav-tabs .nav-link.active')),
    url: location.href,
    data,
    daftar,
  };
  const teks = JSON.stringify(hasil);
  console.log(teks);
  navigator.clipboard.writeText(teks).then(
    () => console.log('TERSALIN - tempel di menu LPSE'),
    () => console.log('Gagal menyalin otomatis. Salin teks JSON di atas secara manual.'),
  );
})();`;

function bentukKartu(j) {
  const d = j.data || {};
  const daftar = j.daftar || [];
  const ambil = (...kunci) => {
    for (const k of kunci) if (d[k]) return d[k];
    return '';
  };
  const cari = (kolom) => {
    const b = daftar.find((x) => x[kolom]);
    return b ? b[kolom] : '';
  };
  const bersih = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== ''));
  return {
    jenis: /nontender/i.test(j.url) ? 'nontender' : 'lelang',
    nama: ambil('Nama Paket', 'Nama Tender'),
    tahap: ambil('Tahap Paket Saat Ini'),
    satuan: ambil('Satuan Kerja'),
    kartu: bersih({
      judul: ambil('Nama Paket', 'Nama Tender'),
      metode: ambil('Metode Pengadaan'),
      sumber_dana: cari('Sumber Dana') || ambil('Sumber Dana'),
      satuan_kerja: ambil('Satuan Kerja'),
      tanggal: ambil('Tanggal Pembuatan'),
      lokasi: ambil('Lokasi Pekerjaan'),
      tahun_anggaran: ambil('Tahun Anggaran'),
      pagu: ambil('Nilai Pagu Paket', 'Pagu'),
      hps: ambil('Nilai HPS Paket', 'HPS'),
      pemenang: cari('Nama Pemenang'),
      harga: cari('Harga Kontrak'),
      alamat: cari('Alamat'),
    }),
  };
}

function tanggalIso(teks) {
  const bulan = { januari: '01', februari: '02', maret: '03', april: '04', mei: '05', juni: '06', juli: '07', agustus: '08', september: '09', oktober: '10', november: '11', desember: '12' };
  const m = /^(\d{1,2}) ([A-Za-zÀ-ÿ]+) (\d{4})$/.exec((teks || '').trim());
  if (!m || !bulan[m[2].toLowerCase()]) return null;
  return m[3] + '-' + bulan[m[2].toLowerCase()] + '-' + m[1].padStart(2, '0');
}

export default function LpseMenu() {
  const [teks, setTeks] = useState('');
  const [staged, setStaged] = useState({});
  const [pesan, setPesan] = useState('');
  const [busy, setBusy] = useState(false);

  function tambahkan() {
    const baris = teks.split('\n').map((s) => s.trim()).filter(Boolean);
    if (!baris.length) return setPesan('Kotak masih kosong. Tempel hasil dari Console dulu.');
    const baru = { ...staged };
    let gagal = 0;
    baris.forEach((s) => {
      try {
        const j = JSON.parse(s);
        const m = (j.url || '').match(/\/(\d{8,})/);
        if (!m) throw new Error('kode paket tidak ditemukan');
        const kode = m[1];
        const b = bentukKartu(j);
        const lama = baru[kode] || { kartu: {}, tab: [] };
        baru[kode] = {
          kode,
          jenis: b.jenis,
          nama: b.nama || lama.nama || '',
          tahap: b.tahap || lama.tahap || '',
          satuan: b.satuan || lama.satuan || '',
          kartu: { ...lama.kartu, ...b.kartu },
          tab: [...new Set([...lama.tab, j.tab || 'Tidak diketahui'])],
        };
      } catch (e) {
        gagal++;
      }
    });
    setStaged(baru);
    setTeks('');
    setPesan(
      'Ditambahkan. Paket di daftar: ' + Object.keys(baru).length +
      (gagal ? '. Ada ' + gagal + ' baris yang tidak terbaca, periksa lagi hasil copy-nya.' : '.'),
    );
  }

  async function simpanSemua() {
    const list = Object.values(staged);
    if (!list.length) return setPesan('Belum ada paket untuk disimpan.');
    setBusy(true);
    try {
      const sb = getSupabase();
      const kodes = list.map((s) => s.kode);
      const ada = await sb.from('lpse_paket')
        .select('kode,kartu,nama_tampil,jenis,tahap,satuan_kerja')
        .in('kode', kodes);
      if (ada.error) throw new Error(ada.error.message);
      const peta = {};
      (ada.data || []).forEach((r) => { peta[r.kode] = r; });

      const rows = list.map((s) => {
        const lama = peta[s.kode] || {};
        return {
          kode: s.kode,
          jenis: s.jenis,
          nama_tampil: s.nama || lama.nama_tampil || s.kode,
          tahap: s.tahap || lama.tahap || null,
          satuan_kerja: s.satuan || lama.satuan_kerja || null,
          tanggal_paket: tanggalIso(s.kartu.tanggal) || lama.tanggal_paket || null,
          kartu: { ...(lama.kartu || {}), ...s.kartu },
          tanggal_paket: tanggalIso(s.kartu.tanggal) || lama.tanggal_paket || null,
          diambil_pada: new Date().toISOString(),
        };
      });

      const up = await sb.from('lpse_paket').upsert(rows, { onConflict: 'kode' });
      if (up.error) throw new Error(up.error.message);
      setStaged({});
      setPesan('Tersimpan ' + rows.length + ' paket ke database.');
    } catch (e) {
      setPesan('Gagal menyimpan: ' + e.message);
    } finally {
      setBusy(false);
    }
  }

  const daftar = Object.values(staged);

  return (
    <section className="rd-kotak">
      <h2>LPSE Kabupaten Langkat</h2>
      <p style={{ fontSize: 12, fontStyle: 'italic', color: '#6b7280', margin: '2px 0 14px' }}>
        Sumber: spse.inaproc.id/langkatkab. Diperbarui manual secara berkala.
      </p>

      <p className="rd-catatan" style={{ marginBottom: 10 }}>
        Caranya sama untuk tender dan non tender. Bedanya hanya di daftar paket yang dibuka.
        Satu paket cukup dibuka satu kali. Kalau muncul <b>Akses Ditolak</b>, berhenti dan tunggu beberapa jam.
      </p>

      <ol style={{ paddingLeft: 18, fontSize: 14, lineHeight: 1.7 }}>
        <li>Klik tombol <b>Salin kode</b> di bawah.</li>
        <li>
          Buka Chrome, lalu pilih daftar sesuai jenis paketnya:
          <ul style={{ margin: '4px 0 4px 16px' }}>
            <li><b>Tender:</b> spse.inaproc.id/langkatkab/lelang</li>
            <li><b>Non Tender:</b> spse.inaproc.id/langkatkab/nontender</li>
          </ul>
        </li>
        <li>Klik <b>satu</b> paket dari daftar. Jangan mengetik alamat sendiri.</li>
        <li>Di halaman paket, pastikan tab <b>Pengumuman</b> aktif. Tekan <b>F12</b>, lalu pilih tab <b>Console</b>.</li>
        <li>Pertama kali saja: ketik <b>allow pasting</b> lalu Enter.</li>
        <li>Tempel kode (Ctrl+V) di Console, lalu Enter. Akan muncul tulisan <b>TERSALIN</b>.</li>
        <li>
          Kembali ke halaman ini. Tempel (Ctrl+V) di kotak <b>Tempel hasil dari Console di sini</b>,
          lalu klik <b>Tambahkan</b>. Sama untuk tender dan non tender. Jenisnya dicatat otomatis dari alamat halaman.
        </li>
        <li>
          Untuk pemenang: di paket yang sama, klik tab <b>Pemenang Berkontrak</b>, lalu ulangi langkah 4 sampai 7.
          Datanya digabung ke paket yang sama.
        </li>
        <li>Ulangi untuk paket lain. Setelah selesai, klik <b>Simpan semua ke database</b>.</li>
      </ol>

      <div className="rd-baris-aksi" style={{ marginBottom: 8 }}>
        <button type="button" className="btn-xs utama" onClick={() => navigator.clipboard.writeText(KODE_CONSOLE).then(() => setPesan('Kode disalin. Tempel di Console.'), () => setPesan('Gagal menyalin. Pilih kotak kode lalu salin manual.'))}>
          Salin kode
        </button>
      </div>
      <pre style={{ maxHeight: 160, overflow: 'auto', fontSize: 11, background: '#F7F4FF', padding: 10, borderRadius: 12, border: '1px solid #DCC8FF' }}>
        {KODE_CONSOLE}
      </pre>

      <label className="rd-label">Tempel hasil dari Console di sini
        <textarea rows={4} value={teks} onChange={(e) => setTeks(e.target.value)} />
      </label>
      <div className="rd-baris-aksi" style={{ marginBottom: 12 }}>
        <button type="button" className="btn-xs utama" onClick={tambahkan}>Tambahkan</button>
        <button type="button" className="btn-xs" onClick={() => { setStaged({}); setPesan('Daftar dikosongkan.'); }}>Kosongkan daftar</button>
        <button type="button" className="btn-xs utama" disabled={busy || daftar.length === 0} onClick={simpanSemua}>
          Simpan semua ke database
        </button>
      </div>

      {pesan && <p className="rd-catatan">{pesan}</p>}

      {daftar.map((s) => (
        <article key={s.kode} className="rd-baris">
          <p className="rd-baris-judul">{s.nama || '(nama belum terbaca)'}</p>
          <p className="rd-baris-meta">
            Kode {s.kode} • {s.jenis === 'nontender' ? 'Non tender' : 'Tender'} • {s.tab.join(', ')}
          </p>
          <p className="rd-baris-meta">
            Terisi: {Object.keys(s.kartu).length} data. HPS: {s.kartu.hps || 'belum ada'} • Pemenang: {s.kartu.pemenang || 'belum ada'}
          </p>
        </article>
      ))}
    </section>
  );
}
