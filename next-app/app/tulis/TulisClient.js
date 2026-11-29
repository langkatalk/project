'use client';

// Halaman Tulis Berita (Next.js). Semua fitur versi HTML lama dipertahankan.

import '../styles/tulis.css';
import { useEffect, useRef, useState } from 'react';
import { getSupabase } from '../../lib/supabase';

const ROLE_BOLEH = ['direktur', 'pemred', 'redaktur', 'editor', 'reporter', 'kontributor'];
const RUBRIK_CADANGAN = ['Investigasi', 'Ruang Gelap', 'Politik', 'Panggung', 'Ekonomi Gelap', 'Opini', 'Kilas Info'];
const KUNCI_LOKAL = 'lk_tulis_draf_v2';
const BATAS_MENTAH = 1024 * 1024;
const COVER_W = 1200;
const COVER_H = 600;
const COVER_MAX_KB = 300;
const MIN_KATA = 50;
const SITUS = 'https://langkatalk.my.id';
const YT_RE = /(?:youtube\.com\/watch\?v=|youtu\.be\/)([A-Za-z0-9_-]{6,})/;
const TABEL = '<table><thead><tr><th>Kolom 1</th><th>Kolom 2</th></tr></thead><tbody><tr><td>Data A</td><td>Data B</td></tr></tbody></table><p><br></p>';

const IKON = {
  undo: ['M9 14 4 9l5-5', 'M4 9h10a6 6 0 0 1 0 12h-3'],
  redo: ['M15 14l5-5-5-5', 'M20 9H10a6 6 0 0 0 0 12h3'],
  hapus: ['M20 20H9L4 15l10-10 6 6-4 4', 'M9 20h11'],
  kiri: ['M3 6h18', 'M3 12h12', 'M3 18h18'],
  tengah: ['M3 6h18', 'M6 12h12', 'M3 18h18'],
  kanan: ['M3 6h18', 'M9 12h12', 'M3 18h18'],
  rata: ['M3 6h18', 'M3 12h18', 'M3 18h18'],
  daftar: ['M9 6h12', 'M9 12h12', 'M9 18h12', 'M4 6h.01', 'M4 12h.01', 'M4 18h.01'],
  kurang: ['M3 6h18', 'M11 12h10', 'M3 18h18', 'M7 9l-3 3 3 3'],
  tambah: ['M3 6h18', 'M11 12h10', 'M3 18h18', 'M4 9l3 3-3 3'],
  garis: ['M3 12h18'],
  sorot: ['M9 11l-6 6v3h3l6-6', 'M14 4l6 6-8 8-6-6z'],
  kutip: ['M7 17h3l2-4V7H6v6h3z', 'M14 17h3l2-4V7h-6v6h3z'],
  tautan: ['M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1', 'M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1'],
  gambar: ['M3 3h18v18H3z', 'M8.5 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z', 'M21 15l-5-5L5 21'],
  koran: ['M3 4h18v16H3z', 'M7 8h10', 'M7 12h10', 'M7 16h6'],
  tabel: ['M3 3h18v18H3z', 'M3 9h18', 'M3 15h18', 'M9 3v18'],
  video: ['M2 5h14v14H2z', 'M22 8l-6 4 6 4z'],
  kode: ['M16 18l6-6-6-6', 'M8 6l-6 6 6 6'],
};

function Ikon({ nama }) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {IKON[nama].map((d, i) => <path key={i} d={d} />)}
    </svg>
  );
}

const AWAL = {
  title: '', category: '', description: '', source: '', topic: '', author_name: '',
  meta_title: '', meta_description: '', cover_caption: '', cover_url: '',
  allow_comment: true, show_on_home: true, tags: [], related_ids: [],
  is_pin: false, pin_kunci: '',
};

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}

function jumlahKata(teks) {
  return teks.split(/\s+/).filter(Boolean).length;
}

function buatSlug(teks) {
  const dasar = (teks || '').toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '').trim().replace(/\s+/g, '-').replace(/-+/g, '-').slice(0, 70) || 'berita';
  return dasar + '-' + Date.now().toString(36);
}

function waktu() {
  return new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' });
}

// Bersihkan HTML sebelum disimpan atau ditampilkan (sama aturannya dengan versi HTML)
function bersihkan(html) {
  const doc = new DOMParser().parseFromString('<div>' + (html || '') + '</div>', 'text/html');
  const akar = doc.body.firstElementChild;
  if (!akar) return '';

  akar.querySelectorAll('script,style,object,embed,form,input,button,textarea,select,meta,link,base,svg,math')
    .forEach((n) => n.remove());

  akar.querySelectorAll('iframe').forEach((f) => {
    const src = f.getAttribute('src') || '';
    const aman = /^https:\/\/(www\.youtube(-nocookie)?\.com\/embed\/|www\.tiktok\.com\/embed\/|www\.instagram\.com\/|www\.facebook\.com\/plugins\/)/.test(src);
    if (!aman) f.remove();
  });

  akar.querySelectorAll('*').forEach((el) => {
    Array.from(el.attributes).forEach((a) => {
      const nama = a.name.toLowerCase();
      const nilai = a.value.trim().toLowerCase().replace(/\s/g, '');
      if (nama.indexOf('on') === 0 || nama === 'style') el.removeAttribute(a.name);
      else if (['href', 'src', 'xlink:href', 'action', 'formaction'].indexOf(nama) !== -1 &&
               (nilai.indexOf('javascript:') === 0 || nilai.indexOf('data:text') === 0)) {
        el.removeAttribute(a.name);
      }
    });
    if (el.tagName === 'A') {
      el.setAttribute('rel', 'noopener nofollow');
      if (/^https?:\/\//i.test(el.getAttribute('href') || '')) el.setAttribute('target', '_blank');
    }
    if (el.tagName === 'IMG') {
      el.setAttribute('loading', 'lazy');
      el.setAttribute('decoding', 'async');
      if (!el.getAttribute('alt')) el.setAttribute('alt', 'Ilustrasi berita');
    }
    if (el.tagName === 'IFRAME') {
      el.setAttribute('loading', 'lazy');
      el.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-popups');
    }
  });

  return akar.innerHTML;
}

function muatGambar(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('File gambar tidak bisa dibaca.'));
    img.src = url;
  });
}

function keBlob(canvas, tipe, kualitas) {
  return new Promise((resolve) => canvas.toBlob(resolve, tipe, kualitas));
}

// Sampul: potong 2:1, ukuran 1200 × 600, WebP (cadangan JPG)
async function prosesCover(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await muatGambar(url);
    const sw = img.naturalWidth;
    const sh = img.naturalHeight;
    let sx = 0, sy = 0, cw = sw, ch = sh;
    if (sw / sh > 2) { cw = sh * 2; sx = (sw - cw) / 2; } else { ch = sw / 2; sy = (sh - ch) / 2; }

    const canvas = document.createElement('canvas');
    canvas.width = COVER_W;
    canvas.height = COVER_H;
    canvas.getContext('2d').drawImage(img, sx, sy, cw, ch, 0, 0, COVER_W, COVER_H);

    let blob = await keBlob(canvas, 'image/webp', 0.8);
    let ext = 'webp';
    if (!blob || blob.type !== 'image/webp') { blob = await keBlob(canvas, 'image/jpeg', 0.8); ext = 'jpg'; }
    if (!blob) throw new Error('Gagal mengompres gambar.');
    return { blob, ext, asliLebar: sw };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export default function TulisClient() {
  const editorRef = useRef(null);
  const sumberRef = useRef(null);
  const rangeRef = useRef(null);
  const dRef = useRef(AWAL);
  const userRef = useRef(null);
  const profilRef = useRef(null);
  const artikelRef = useRef(null);
  const kotorRef = useRef(false);
  const terkunciRef = useRef(false);

  const [gerbang, setGerbang] = useState({ tahap: 'cek', pesan: '' }); // cek | tanpa | tulis
  const [profil, setProfil] = useState(null);
  const [d, setD] = useState(AWAL);
  const [tagInput, setTagInput] = useState('');
  const [relatedPilih, setRelatedPilih] = useState('');
  const [rubrik, setRubrik] = useState([]);
  const [terbitList, setTerbitList] = useState([]);
  const [revisi, setRevisi] = useState('');
  const [terkunci, setTerkunci] = useState(false);
  const [sibuk, setSibuk] = useState(false);
  const [sumberAktif, setSumberAktif] = useState(false);
  const [aktif, setAktif] = useState({});
  const [stat, setStat] = useState({ kata: 0, path: 'p' });
  const [autosave, setAutosave] = useState('Belum tersimpan');
  const [infoCover, setInfoCover] = useState('');
  const [toast, setToast] = useState({ teks: '', jenis: '' });
  const [modal, setModal] = useState(null); // 'pratinjau' | 'bacajuga' | null
  const [pratinjauHtml, setPratinjauHtml] = useState('');
  const [pinList, setPinList] = useState(false);

  useEffect(() => { dRef.current = d; }, [d]);

  function set(k, v) {
    kotorRef.current = true;
    setD((p) => ({ ...p, [k]: v }));
  }

  function tampilToast(teks, jenis) {
    setToast({ teks, jenis: jenis || '' });
    clearTimeout(tampilToast.t);
    tampilToast.t = setTimeout(() => setToast({ teks: '', jenis: '' }), jenis === 'err' ? 6000 : 4000);
  }

  function bacaIsi() {
    const txt = sumberRef.current;
    if (txt && txt.classList.contains('on')) return bersihkan(txt.value).trim();
    return bersihkan(editorRef.current ? editorRef.current.innerHTML : '').trim();
  }

  function teksEditor() {
    const tmp = document.createElement('div');
    tmp.innerHTML = bacaIsi();
    return (tmp.textContent || '').replace(/\s+/g, ' ').trim();
  }

  function hitungEditor() {
    kotorRef.current = true;
    const kata = jumlahKata(teksEditor());
    setStat((s) => ({ ...s, kata }));
  }

  function cekAktif() {
    const hasil = {};
    try {
      ['bold', 'italic', 'underline', 'strikeThrough', 'justifyLeft', 'justifyCenter', 'justifyRight', 'justifyFull',
        'insertUnorderedList', 'insertOrderedList'].forEach((c) => {
        hasil[c] = document.queryCommandState(c);
      });
    } catch (e) {}
    return hasil;
  }

  function perbaruiPath() {
    const sel = window.getSelection();
    let node = sel && sel.anchorNode;
    if (node && node.nodeType === 3) node = node.parentNode;
    const ed = editorRef.current;
    const blok = node && node.closest ? node.closest('h1,h2,h3,blockquote,table,ul,ol,p') : null;
    const nama = blok && ed && ed.contains(blok) ? blok.tagName.toLowerCase() : 'p';
    setStat((s) => ({ ...s, path: nama }));
    setAktif(cekAktif());
  }

  // Simpan posisi kursor, supaya tidak hilang saat pop-up atau pilihan dibuka
  useEffect(() => {
    function tangkap() {
      const s = window.getSelection();
      const ed = editorRef.current;
      if (s && s.rangeCount && ed && ed.contains(s.anchorNode)) {
        rangeRef.current = s.getRangeAt(0).cloneRange();
      }
    }
    document.addEventListener('selectionchange', tangkap);
    return () => document.removeEventListener('selectionchange', tangkap);
  }, []);

  function pulihkanSeleksi() {
    const ed = editorRef.current;
    if (!ed) return;
    ed.focus();
    if (rangeRef.current) {
      const s = window.getSelection();
      s.removeAllRanges();
      s.addRange(rangeRef.current);
    }
  }

  function perintah(c, nilai) {
    pulihkanSeleksi();
    document.execCommand(c, false, nilai == null ? null : nilai);
    hitungEditor();
    setAktif(cekAktif());
  }

  function sisipkan(html) {
    pulihkanSeleksi();
    document.execCommand('insertHTML', false, html);
    hitungEditor();
  }

  function aksiLink() {
    const u = (prompt('Tautan (mulai dengan https://)', 'https://') || '').trim();
    if (!u) return;
    if (!/^https?:\/\//i.test(u)) return tampilToast('Tautan harus mulai dengan https://', 'err');
    perintah('createLink', u);
  }

  // Gambar di isi berita wajib punya keterangan
  function aksiGambar() {
    const u = (prompt('Alamat gambar (mulai dengan https://)', 'https://') || '').trim();
    if (!u) return;
    if (!/^https:\/\//i.test(u)) return tampilToast('Alamat gambar harus mulai dengan https://', 'err');
    const ket = (prompt('Keterangan gambar (wajib diisi)', '') || '').trim();
    if (!ket) return tampilToast('Gambar tidak disisipkan: keterangan wajib diisi.', 'err');
    sisipkan('<figure><img src="' + esc(u) + '" alt="' + esc(ket) + '" loading="lazy" decoding="async">' +
      '<figcaption>' + esc(ket) + '</figcaption></figure><p><br></p>');
  }

  function aksiVideo() {
    const u = (prompt('Tempel tautan video (YouTube, TikTok, Instagram, atau Facebook)', 'https://') || '').trim();
    if (!u) return;
    const m = u.match(YT_RE);
    if (m) {
      return sisipkan('<p><iframe src="https://www.youtube.com/embed/' + m[1] + '" title="Video" allowfullscreen></iframe></p><p><br></p>');
    }
    if (/^https:\/\/(www\.)?(tiktok|instagram|facebook)\.com\//i.test(u)) {
      return sisipkan('<p><a href="' + esc(u) + '">' + esc(u) + '</a></p>');
    }
    tampilToast('Tautan video ini belum didukung. Gunakan YouTube, TikTok, Instagram, atau Facebook.', 'err');
  }

  function togglSumber() {
    const ed = editorRef.current;
    const txt = sumberRef.current;
    if (!ed || !txt) return;
    if (txt.classList.contains('on')) {
      ed.innerHTML = bersihkan(txt.value);
      txt.classList.remove('on');
      ed.style.display = '';
      setSumberAktif(false);
    } else {
      txt.value = bersihkan(ed.innerHTML);
      txt.classList.add('on');
      ed.style.display = 'none';
      setSumberAktif(true);
    }
    hitungEditor();
  }

  function tempelRapi(e) {
    const teks = e.clipboardData && e.clipboardData.getData('text/plain');
    if (!teks) return;
    e.preventDefault();
    const isi = teks.replace(/\r\n?/g, '\n').split('\n').map((b) => (
      b.trim() === '' ? '<p><br></p>' : '<p>' + esc(b) + '</p>'
    )).join('');
    sisipkan(isi);
  }

  function aksiToolbar(kode) {
    switch (kode) {
      case 'undo': return perintah('undo');
      case 'redo': return perintah('redo');
      case 'hapus': return perintah('removeFormat');
      case 'bold': return perintah('bold');
      case 'italic': return perintah('italic');
      case 'underline': return perintah('underline');
      case 'strike': return perintah('strikeThrough');
      case 'sub': return perintah('subscript');
      case 'sup': return perintah('superscript');
      case 'kiri': return perintah('justifyLeft');
      case 'tengah': return perintah('justifyCenter');
      case 'kanan': return perintah('justifyRight');
      case 'rata': return perintah('justifyFull');
      case 'daftar': return perintah('insertUnorderedList');
      case 'nomor': return perintah('insertOrderedList');
      case 'kurang': return perintah('outdent');
      case 'tambah': return perintah('indent');
      case 'garis': return perintah('insertHorizontalRule');
      case 'sorot': return perintah('hiliteColor', '#FDE68A');
      case 'link': return aksiLink();
      case 'gambar': return aksiGambar();
      case 'tabel': return sisipkan(TABEL);
      case 'video': return aksiVideo();
      case 'kode': return togglSumber();
      default: return undefined;
    }
  }

  function pilihBlok(e) {
    const v = e.target.value;
    if (v) perintah('formatBlock', v);
    e.target.value = '';
  }

  // Tombol di toolbar tidak boleh mengambil fokus dari editor
  function cegahFokus(e) { e.preventDefault(); }

  /* ---------- Baca juga ---------- */

  function pilihBacaJuga(id) {
    const a = terbitList.find((x) => String(x.id) === String(id));
    if (!a) return tampilToast('Berita tidak ditemukan.', 'err');
    setModal(null);
    sisipkan(
      '<div class="lk-baca-juga"><a href="/baca/' + encodeURIComponent(a.slug || a.id) + '">' +
        (a.cover_url ? '<img src="' + esc(a.cover_url) + '" alt="" loading="lazy">' : '') +
        '<div><span class="lk-bj-label">Baca juga</span><span class="lk-bj-judul">' + esc(a.title) + '</span></div>' +
      '</a></div><p><br></p>'
    );
  }

  /* ---------- Tag dan berita terkait ---------- */

  function tambahTag(teks) {
    const baru = teks.split(',').map((s) => s.trim().replace(/^#/, '').toLowerCase()).filter(Boolean);
    const daftar = dRef.current.tags.slice();
    baru.forEach((t) => { if (daftar.indexOf(t) === -1 && daftar.length < 12) daftar.push(t); });
    set('tags', daftar);
  }

  function hapusTag(i) {
    set('tags', dRef.current.tags.filter((_, n) => n !== i));
  }

  function tambahTerkait() {
    if (!relatedPilih) return;
    const daftar = dRef.current.related_ids.slice();
    if (daftar.indexOf(relatedPilih) === -1 && daftar.length < 6) daftar.push(relatedPilih);
    set('related_ids', daftar);
    setRelatedPilih('');
  }

  function hapusTerkait(i) {
    set('related_ids', dRef.current.related_ids.filter((_, n) => n !== i));
  }

  /* ---------- Sampul ---------- */

  async function unggahCover(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const sb = getSupabase();
    const user = userRef.current;

    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) { e.target.value = ''; return tampilToast('Pilih gambar JPG, PNG, atau WebP.', 'err'); }
    if (file.size > BATAS_MENTAH) { e.target.value = ''; return tampilToast('Ukuran gambar maks 1 MB. Kecilkan dulu, lalu pilih lagi.', 'err'); }
    if (!sb || !user) { e.target.value = ''; return tampilToast('Sesi berakhir. Masuk ulang di Ruang Redaksi.', 'err'); }

    setInfoCover('Memproses gambar…');
    try {
      const hasil = await prosesCover(file);
      const kb = Math.round(hasil.blob.size / 1024);
      const path = 'covers/' + user.id + '/' + Date.now() + '.' + hasil.ext;
      const up = await sb.storage.from('articles').upload(path, hasil.blob, {
        contentType: hasil.blob.type, cacheControl: '31536000', upsert: false,
      });
      if (up.error) throw new Error('Upload gambar gagal: ' + up.error.message);

      const url = sb.storage.from('articles').getPublicUrl(path).data.publicUrl;
      set('cover_url', url);

      let pesan = '1200 × 600 px • ' + kb + ' KB • Rasio 2:1 ✓';
      if (hasil.asliLebar < COVER_W) pesan += ' • Gambar asli lebih kecil dari 1200 px, hasilnya kurang tajam.';
      if (kb > COVER_MAX_KB) pesan += ' • Lebih dari ' + COVER_MAX_KB + ' KB, pertimbangkan gambar yang lebih sederhana.';
      setInfoCover(pesan);
    } catch (err) {
      setInfoCover('Gambar belum terpasang.');
      tampilToast(err.message || 'Gagal memproses gambar.', 'err');
    }
    e.target.value = '';
  }

  /* ---------- Simpan lokal, pulihkan, dan muat naskah ---------- */

  function kumpulkan() {
    const x = dRef.current;
    const hasil = {
      title: x.title.trim(),
      category: x.category,
      description: x.description.trim() || null,
      body: bacaIsi(),
      cover_url: x.cover_url || null,
      cover_caption: x.cover_caption.trim() || null,
      tags: x.tags.slice(),
      source: x.source.trim() || null,
      author_name: x.author_name.trim() || (profilRef.current && (profilRef.current.full_name || profilRef.current.username)) || null,
      topic: x.topic.trim() || null,
      allow_comment: !!x.allow_comment,
      show_on_home: !!x.show_on_home,
      related_ids: x.related_ids.map(Number),
      meta_title: x.meta_title.trim() || null,
      meta_description: x.meta_description.trim() || null,
    };
    if (profilRef.current && profilRef.current.role === 'direktur') {
      hasil.is_pin = !!x.is_pin;
      hasil.pin_kunci = x.is_pin ? (x.pin_kunci || null) : null;
    }
    return hasil;
  }

  function simpanLokal() {
    if (!userRef.current) return;
    try {
      localStorage.setItem(KUNCI_LOKAL, JSON.stringify({ id: artikelRef.current, data: kumpulkan(), savedAt: Date.now() }));
      setAutosave('Tersimpan otomatis • ' + waktu());
      kotorRef.current = false;
    } catch (e) {
      setAutosave('Penyimpanan lokal penuh');
    }
  }

  function hapusLokal() {
    try { localStorage.removeItem(KUNCI_LOKAL); } catch (e) {}
  }

  function isiFormDari(a) {
    setD({
      ...AWAL,
      title: a.title || '',
      category: a.category || '',
      description: a.description || '',
      source: a.source || '',
      topic: a.topic || '',
      author_name: a.author_name || '',
      meta_title: a.meta_title || '',
      meta_description: a.meta_description || '',
      cover_caption: a.cover_caption || '',
      cover_url: a.cover_url || '',
      allow_comment: a.allow_comment !== false,
      show_on_home: a.show_on_home !== false,
      tags: Array.isArray(a.tags) ? a.tags.slice() : [],
      related_ids: Array.isArray(a.related_ids) ? a.related_ids.map(String) : [],
      is_pin: a.is_pin === true,
      pin_kunci: a.pin_kunci || '',
    });
    if (editorRef.current) editorRef.current.innerHTML = bersihkan(a.body || '');
    kotorRef.current = false;
    setTimeout(hitungEditor, 0);
  }

  function pulihLokal() {
    let x = null;
    try { x = JSON.parse(localStorage.getItem(KUNCI_LOKAL) || 'null'); } catch (e) { x = null; }
    if (!x || !x.data || (!x.data.title && !x.data.body)) return;

    if (x.id) {
      tampilToast('Ada draf tersimpan di server. Buka lagi dari halaman Ruang Redaksi.', 'ok');
      return;
    }
    if (!confirm('Ada draf yang belum sempat dikirim di perangkat ini. Pulihkan?')) return;
    const data = x.data;
    setD({ ...AWAL, ...data, tags: data.tags || [], related_ids: (data.related_ids || []).map(String), is_pin: !!data.is_pin });
    if (editorRef.current) editorRef.current.innerHTML = bersihkan(data.body || '');
    setTimeout(hitungEditor, 0);
    tampilToast('Draf dipulihkan dari penyimpanan lokal. Tekan "Simpan draf" untuk menyimpannya ke server.', 'ok');
  }

  async function muatNaskah(id) {
    const sb = getSupabase();
    const r = await sb.from('articles').select('*').eq('id', id).maybeSingle();
    if (r.error || !r.data) return tampilToast('Naskah tidak ditemukan.', 'err');
    const a = r.data;
    if (a.author_id !== userRef.current.id) return tampilToast('Kamu hanya bisa membuka naskah milikmu sendiri.', 'err');

    artikelRef.current = a.id;
    isiFormDari(a);

    if (['draf', 'revisi'].indexOf(a.status) === -1) {
      kunciForm('Naskah ini berstatus "' + a.status + '" dan tidak bisa diubah dari halaman ini.');
      return;
    }
    if (a.status === 'revisi') {
      setRevisi('Catatan revisi dari redaksi: ' + (a.review_note || '-') + '. Perbaiki naskah, lalu ajukan lagi.');
    }
  }

  function kunciForm(teks) {
    terkunciRef.current = true;
    setTerkunci(true);
    if (editorRef.current) editorRef.current.contentEditable = 'false';
    tampilToast(teks, 'ok');
  }

  /* ---------- Simpan draf dan ajukan ---------- */

  async function simpanNaskah() {
    const sb = getSupabase();
    const data = kumpulkan();
    if (!data.title) throw new Error('Judul wajib diisi.');
    if (data.is_pin && !data.pin_kunci) throw new Error('Pilih jenis PIN dulu (Pantau Pembangunan atau Laporan Rakyat).');

    if (!artikelRef.current) {
      const slug = buatSlug(data.title);
      const baru = {
        ...data,
        slug,
        status: 'draf',
        author_id: userRef.current.id,
        canonical_url: SITUS + '/baca/' + slug,
      };
      const ins = await sb.from('articles').insert(baru).select('id').single();
      if (ins.error) throw new Error('Gagal menyimpan: ' + ins.error.message);
      artikelRef.current = ins.data.id;
      window.history.replaceState(null, '', '/tulis?id=' + ins.data.id);
    } else {
      // Status tidak dikirim: status tetap (draf atau revisi). Pengajuan lewat advance_article.
      const up = await sb.from('articles').update(data).eq('id', artikelRef.current);
      if (up.error) throw new Error('Gagal menyimpan perubahan: ' + up.error.message);
    }
    simpanLokal();
    return artikelRef.current;
  }

  async function aksiSimpanDraf() {
    if (terkunciRef.current || sibuk) return;
    setSibuk(true);
    try {
      await simpanNaskah();
      tampilToast('Draf tersimpan ke server pukul ' + waktu() + '.', 'ok');
    } catch (e) {
      tampilToast(e.message, 'err');
    } finally {
      setSibuk(false);
    }
  }

  // Keterangan gambar wajib diisi. Gambar di kotak "Baca juga" tidak dihitung.
  function cekKeteranganGambar(x) {
    if (x.cover_url && !x.cover_caption) return 'Isi keterangan gambar sampul dulu.';
    const ed = editorRef.current;
    if (!ed) return '';
    const gambar = Array.from(ed.querySelectorAll('img')).filter((im) => !im.closest('.lk-baca-juga'));
    for (let i = 0; i < gambar.length; i++) {
      const im = gambar[i];
      const fig = im.closest('figure');
      const cap = fig && fig.querySelector('figcaption');
      if (!cap || !cap.textContent.trim()) {
        im.style.outline = '3px solid #DC2626';
        im.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return 'Gambar ke-' + (i + 1) + ' di isi berita belum ada keterangan (ditandai merah). Tambahkan keterangan atau hapus gambarnya.';
      }
      im.style.outline = '';
    }
    return '';
  }

  async function aksiAjukan() {
    if (terkunciRef.current || sibuk) return;
    const x = kumpulkan();
    if (!x.title) return tampilToast('Judul wajib diisi.', 'err');
    if (!x.category) return tampilToast('Pilih rubrik dulu.', 'err');
    if (!x.description) return tampilToast('Isi deskripsi singkat dulu.', 'err');
    const kata = jumlahKata(teksEditor());
    if (kata < MIN_KATA) return tampilToast('Isi berita minimal ' + MIN_KATA + ' kata sebelum diajukan. Sekarang ' + kata + ' kata.', 'err');
    const salah = cekKeteranganGambar(x);
    if (salah) return tampilToast(salah, 'err');
    if (!confirm('Ajukan naskah ini ke redaksi? Setelah diajukan, naskah tidak bisa diubah sampai redaksi meminta revisi.')) return;

    const sb = getSupabase();
    setSibuk(true);
    try {
      await simpanNaskah();
      const r = await sb.rpc('advance_article', { p_id: artikelRef.current, p_to: 'diajukan', p_note: null });
      if (r.error) throw new Error('Gagal mengajukan: ' + r.error.message);
      hapusLokal();
      resetBaru('Naskah sudah diajukan ke redaksi. Silakan tulis berita baru.');
    } catch (e) {
      tampilToast(e.message, 'err');
    } finally {
      setSibuk(false);
    }
  }

  function resetBaru(teks) {
    artikelRef.current = null;
    kotorRef.current = false;
    setD({ ...AWAL, author_name: (profilRef.current && (profilRef.current.full_name || profilRef.current.username)) || '' });
    if (editorRef.current) editorRef.current.innerHTML = '';
    if (sumberRef.current) { sumberRef.current.value = ''; sumberRef.current.classList.remove('on'); }
    if (editorRef.current) editorRef.current.style.display = '';
    setSumberAktif(false);
    setRevisi('');
    setInfoCover('');
    setAutosave('');
    setStat({ kata: 0, path: 'p' });
    window.history.replaceState(null, '', '/tulis');
    tampilToast(teks, 'ok');
  }

  /* ---------- Pratinjau dan keluar ---------- */

  function bukaPratinjau() {
    const judul = d.title.trim() || '(Tanpa judul)';
    const gambar = d.cover_url
      ? '<figure style="margin:0"><img class="tl-pratinjau-gambar" src="' + esc(d.cover_url) + '" alt="' + esc(judul) + '">' +
        (d.cover_caption ? '<figcaption style="font-style:italic;font-size:13px;color:#6B6890;text-align:center">' + esc(d.cover_caption) + '</figcaption>' : '') +
        '</figure>'
      : '';
    setPratinjauHtml(
      '<div class="tl-info">' + esc(d.category || 'Umum') + ' • Oleh ' + esc(d.author_name) + '</div>' +
      '<h2 style="font-family:Sora,sans-serif;font-size:24px;line-height:1.2;margin:8px 0">' + esc(judul) + '</h2>' +
      gambar +
      '<div class="tl-area" style="min-height:0;padding:0">' + bacaIsi() + '</div>'
    );
    setModal('pratinjau');
  }

  async function keluar() {
    if (kotorRef.current) simpanLokal();
    const sb = getSupabase();
    if (sb) await sb.auth.signOut();
    window.location.href = '/redaksi';
  }

  /* ---------- Mulai: cek akun, muat rubrik dan berita terbit, lalu isi form ---------- */

  useEffect(() => {
    let batal = false;
    const sb = getSupabase();
    if (!sb) { setGerbang({ tahap: 'tanpa', pesan: 'Koneksi ke database belum siap.' }); return; }

    (async () => {
      const s = await sb.auth.getSession();
      const user = s.data && s.data.session && s.data.session.user;
      if (!user) { if (!batal) setGerbang({ tahap: 'tanpa', pesan: 'Silakan masuk dulu di Ruang Redaksi untuk menulis berita.' }); return; }

      const p = await sb.from('profiles').select('id,username,full_name,role,is_active').eq('id', user.id).maybeSingle();
      if (!p.data || p.data.is_active === false) {
        await sb.auth.signOut();
        if (!batal) setGerbang({ tahap: 'tanpa', pesan: 'Akun belum aktif atau belum punya profil. Hubungi direktur.' });
        return;
      }
      if (ROLE_BOLEH.indexOf(p.data.role) === -1) {
        if (!batal) setGerbang({ tahap: 'tanpa', pesan: 'Peran kamu belum punya izin menulis berita. Hubungi direktur.' });
        return;
      }

      userRef.current = user;
      profilRef.current = p.data;
      if (batal) return;
      setProfil(p.data);
      setGerbang({ tahap: 'tulis', pesan: '' });
      setD((prev) => ({ ...prev, author_name: p.data.full_name || p.data.username || '' }));

      const [rb, ar] = await Promise.all([
        sb.from('categories').select('name').order('sort', { ascending: true }),
        sb.from('articles').select('id,title,slug,cover_url').eq('status', 'terbit').is('deleted_at', null).order('published_at', { ascending: false }).limit(50),
      ]);
      if (batal) return;
      setRubrik(!rb.error && rb.data && rb.data.length ? rb.data.map((x) => x.name) : RUBRIK_CADANGAN);
      setTerbitList(!ar.error && ar.data ? ar.data : []);

      const id = new URLSearchParams(window.location.search).get('id');
      if (id) await muatNaskah(id);
      else pulihLokal();
    })();

    const timer = setInterval(() => { if (kotorRef.current) simpanLokal(); }, 30000);
    return () => { batal = true; clearInterval(timer); };
  }, []);

  // Peringatan saat tab ditutup ada perubahan yang belum tersimpan
  useEffect(() => {
    function peringatkan(e) {
      if (kotorRef.current && !terkunciRef.current) { e.preventDefault(); e.returnValue = ''; }
    }
    window.addEventListener('beforeunload', peringatkan);
    return () => window.removeEventListener('beforeunload', peringatkan);
  }, []);

  /* ---------- Tampilan ---------- */

  if (gerbang.tahap === 'cek') {
    return <main className="tl-masuk"><section className="tl-kartu"><p className="tl-teks">Memuat…</p></section></main>;
  }

  if (gerbang.tahap === 'tanpa') {
    return (
      <main className="tl-masuk">
        <section className="tl-kartu">
          <p className="tl-teks">{gerbang.pesan}</p>
          <a className="btn btn-utama tl-lebar" href="/redaksi">Buka Ruang Redaksi</a>
        </section>
      </main>
    );
  }

  const kolomPin = profil && profil.role === 'direktur';
  const kunciInput = terkunci || sibuk;

  return (
    <div className="tl-halaman">
      <header className="tl-header">
        <a className="tl-header-judul" href="/redaksi">
          Tulis Berita
          <small>Langkatalk • Ruang penulis</small>
        </a>
        <div className="tl-header-aksi">
          <a className="btn btn-tutup btn-kecil" href="/redaksi">Ruang Redaksi</a>
          <button type="button" className="btn btn-keluar btn-kecil" onClick={keluar}>Keluar</button>
        </div>
      </header>

      <main className="tl-utama">
        <div className="tl-kolom">
          {revisi && <p className="tl-catatan">{revisi}</p>}

          <section className="tl-kartu">
            <label className="tl-label">Judul
              <input type="text" maxLength={150} placeholder="Tulis judul berita" value={d.title}
                disabled={kunciInput} onChange={(e) => set('title', e.target.value)} />
            </label>
            <p className="tl-hitung">{150 - d.title.length} karakter tersisa</p>
          </section>

          <section className="tl-kartu">
            <h2>Gambar sampul</h2>
            <div className="tl-tabel-ukuran">
              <div><b>Rasio</b> 2:1</div>
              <div><b>Ukuran</b> 1200 × 600 px</div>
              <div><b>Format</b> WebP (atau JPG)</div>
              <div><b>Maks file</b> 1 MB sebelum dikompres</div>
            </div>
            <input type="file" accept="image/*" disabled={kunciInput} onChange={unggahCover} />
            <p className="tl-info">{infoCover || 'Foto akan dipotong otomatis ke 2:1, lalu dikompres.'}</p>
            {d.cover_url && (
              <div style={{ marginTop: 12 }}>
                <img className="tl-pratinjau-gambar" src={d.cover_url} alt="Pratinjau sampul" width={1200} height={600} />
              </div>
            )}
            <label className="tl-label" style={{ marginTop: 12 }}>Keterangan gambar sampul (wajib jika ada sampul)
              <input type="text" maxLength={160} placeholder="Contoh: Massa aksi di depan gedung DPRD Langkat"
                value={d.cover_caption} disabled={kunciInput} onChange={(e) => set('cover_caption', e.target.value)} />
            </label>
          </section>

          <section className="tl-kartu tl-editor-kartu">
            <h2>Isi berita</h2>

            <div className="tl-toolbar" role="toolbar" aria-label="Alat tulis">
              <div className="tl-baris">
                <button type="button" className="tl-btn" title="Urungkan" aria-label="Urungkan" onMouseDown={cegahFokus} onClick={() => aksiToolbar('undo')} disabled={kunciInput}><Ikon nama="undo" /></button>
                <button type="button" className="tl-btn" title="Ulangi" aria-label="Ulangi" onMouseDown={cegahFokus} onClick={() => aksiToolbar('redo')} disabled={kunciInput}><Ikon nama="redo" /></button>
                <button type="button" className="tl-btn" title="Hapus format" aria-label="Hapus format" onMouseDown={cegahFokus} onClick={() => aksiToolbar('hapus')} disabled={kunciInput}><Ikon nama="hapus" /></button>
                <span className="tl-sep" />
                <select className="tl-pilih" aria-label="Jenis paragraf" defaultValue="" disabled={kunciInput}
                  onChange={pilihBlok}>
                  <option value="P">Paragraf</option>
                  <option value="H1">Judul 1</option>
                  <option value="H2">Judul 2</option>
                  <option value="H3">Judul 3</option>
                  <option value="BLOCKQUOTE">Kutipan</option>
                </select>
                <select className="tl-pilih" aria-label="Ukuran teks" defaultValue="" disabled={kunciInput}
                  onChange={(e) => { if (e.target.value) perintah('fontSize', e.target.value); e.target.value = ''; }}>
                  <option value="">Ukuran</option>
                  <option value="2">Kecil</option>
                  <option value="3">Normal</option>
                  <option value="4">Sedang</option>
                  <option value="5">Besar</option>
                  <option value="6">Sangat besar</option>
                </select>
                <select className="tl-pilih" aria-label="Warna teks" defaultValue="" disabled={kunciInput}
                  onChange={(e) => { if (e.target.value) perintah('foreColor', e.target.value); e.target.value = ''; }}>
                  <option value="">Warna</option>
                  <option value="#000000">Hitam</option>
                  <option value="#161133">Navy</option>
                  <option value="#5A2FCF">Ungu Hulu</option>
                  <option value="#2D5CF0">Biru Wampu</option>
                  <option value="#20CDCB">Cyan Muara</option>
                  <option value="#FFA257">Jingga</option>
                  <option value="#6B6890">Abu</option>
                  <option value="#DC2626">Merah</option>
                </select>
                <span className="tl-sep" />
                <button type="button" className={'tl-btn tl-btn-teks-b' + (aktif.bold ? ' on' : '')} title="Tebal" aria-label="Tebal" aria-pressed={!!aktif.bold} onMouseDown={cegahFokus} onClick={() => aksiToolbar('bold')} disabled={kunciInput}>B</button>
                <button type="button" className={'tl-btn tl-btn-teks-i' + (aktif.italic ? ' on' : '')} title="Miring" aria-label="Miring" aria-pressed={!!aktif.italic} onMouseDown={cegahFokus} onClick={() => aksiToolbar('italic')} disabled={kunciInput}>I</button>
                <button type="button" className={'tl-btn tl-btn-teks-u' + (aktif.underline ? ' on' : '')} title="Garis bawah" aria-label="Garis bawah" aria-pressed={!!aktif.underline} onMouseDown={cegahFokus} onClick={() => aksiToolbar('underline')} disabled={kunciInput}>U</button>
                <button type="button" className={'tl-btn tl-btn-teks-s' + (aktif.strikeThrough ? ' on' : '')} title="Coret" aria-label="Coret" aria-pressed={!!aktif.strikeThrough} onMouseDown={cegahFokus} onClick={() => aksiToolbar('strike')} disabled={kunciInput}>S</button>
                <button type="button" className="tl-btn" title="Subskrip" aria-label="Subskrip" onMouseDown={cegahFokus} onClick={() => aksiToolbar('sub')} disabled={kunciInput}>x₂</button>
                <button type="button" className="tl-btn" title="Superskrip" aria-label="Superskrip" onMouseDown={cegahFokus} onClick={() => aksiToolbar('sup')} disabled={kunciInput}>x²</button>
                <span className="tl-sep" />
                <button type="button" className="tl-btn" title="Sorot" aria-label="Sorot" onMouseDown={cegahFokus} onClick={() => aksiToolbar('sorot')} disabled={kunciInput}><Ikon nama="sorot" /></button>
              </div>

              <div className="tl-baris">
                <button type="button" className={'tl-btn' + (aktif.justifyLeft ? ' on' : '')} title="Rata kiri" aria-label="Rata kiri" onMouseDown={cegahFokus} onClick={() => aksiToolbar('kiri')} disabled={kunciInput}><Ikon nama="kiri" /></button>
                <button type="button" className={'tl-btn' + (aktif.justifyCenter ? ' on' : '')} title="Rata tengah" aria-label="Rata tengah" onMouseDown={cegahFokus} onClick={() => aksiToolbar('tengah')} disabled={kunciInput}><Ikon nama="tengah" /></button>
                <button type="button" className={'tl-btn' + (aktif.justifyRight ? ' on' : '')} title="Rata kanan" aria-label="Rata kanan" onMouseDown={cegahFokus} onClick={() => aksiToolbar('kanan')} disabled={kunciInput}><Ikon nama="kanan" /></button>
                <button type="button" className={'tl-btn' + (aktif.justifyFull ? ' on' : '')} title="Rata kiri-kanan" aria-label="Rata kiri-kanan" onMouseDown={cegahFokus} onClick={() => aksiToolbar('rata')} disabled={kunciInput}><Ikon nama="rata" /></button>
                <span className="tl-sep" />
                <button type="button" className={'tl-btn' + (aktif.insertUnorderedList ? ' on' : '')} title="Daftar titik" aria-label="Daftar titik" onMouseDown={cegahFokus} onClick={() => aksiToolbar('daftar')} disabled={kunciInput}><Ikon nama="daftar" /></button>
                <button type="button" className={'tl-btn' + (aktif.insertOrderedList ? ' on' : '')} title="Daftar nomor" aria-label="Daftar nomor" onMouseDown={cegahFokus} onClick={() => aksiToolbar('nomor')} disabled={kunciInput}>1.</button>
                <button type="button" className="tl-btn" title="Kurangi menjorok" aria-label="Kurangi menjorok" onMouseDown={cegahFokus} onClick={() => aksiToolbar('kurang')} disabled={kunciInput}><Ikon nama="kurang" /></button>
                <button type="button" className="tl-btn" title="Tambah menjorok" aria-label="Tambah menjorok" onMouseDown={cegahFokus} onClick={() => aksiToolbar('tambah')} disabled={kunciInput}><Ikon nama="tambah" /></button>
                <span className="tl-sep" />
                <button type="button" className="tl-btn" title="Garis pemisah" aria-label="Garis pemisah" onMouseDown={cegahFokus} onClick={() => aksiToolbar('garis')} disabled={kunciInput}><Ikon nama="garis" /></button>
                <button type="button" className="tl-btn" title="Kutipan" aria-label="Kutipan" onMouseDown={cegahFokus} onClick={() => perintah('formatBlock', 'BLOCKQUOTE')} disabled={kunciInput}><Ikon nama="kutip" /></button>
              </div>

              <div className="tl-baris">
                <button type="button" className="tl-btn" title="Sisipkan tautan" aria-label="Sisipkan tautan" onMouseDown={cegahFokus} onClick={() => aksiToolbar('link')} disabled={kunciInput}><Ikon nama="tautan" /></button>
                <button type="button" className="tl-btn" title="Gambar dari alamat (wajib ada keterangan)" aria-label="Gambar" onMouseDown={cegahFokus} onClick={() => aksiToolbar('gambar')} disabled={kunciInput}><Ikon nama="gambar" /></button>
                <button type="button" className="tl-btn" title="Sisipkan Baca juga" aria-label="Baca juga" onMouseDown={cegahFokus} onClick={() => setModal('bacajuga')} disabled={kunciInput}><Ikon nama="koran" /><span className="tl-btn-label">Baca juga</span></button>
                <button type="button" className="tl-btn" title="Tabel" aria-label="Tabel" onMouseDown={cegahFokus} onClick={() => aksiToolbar('tabel')} disabled={kunciInput}><Ikon nama="tabel" /></button>
                <button type="button" className="tl-btn" title="Video (YouTube, TikTok, Instagram, Facebook)" aria-label="Video" onMouseDown={cegahFokus} onClick={() => aksiToolbar('video')} disabled={kunciInput}><Ikon nama="video" /></button>
                <span className="tl-sep" />
                <button type="button" className={'tl-btn' + (sumberAktif ? ' on' : '')} title="Lihat kode HTML" aria-label="Kode HTML" onMouseDown={cegahFokus} onClick={() => aksiToolbar('kode')} disabled={kunciInput}><Ikon nama="kode" /></button>
              </div>
            </div>

            <div ref={editorRef} className="tl-area" contentEditable={!terkunci}
              suppressContentEditableWarning spellCheck="true" aria-label="Isi berita"
              onInput={hitungEditor} onKeyUp={perbaruiPath} onMouseUp={perbaruiPath}
              onPaste={tempelRapi} />
            <textarea ref={sumberRef} className="tl-sumber" spellCheck="false" aria-label="Kode HTML" />

            <div className="tl-statusbar">
              <span>Elemen: {stat.path}</span>
              <span>{stat.kata} kata • {Math.max(1, Math.ceil(stat.kata / 200))} menit baca</span>
            </div>
          </section>
        </div>

        <aside className="tl-samping">
          <section className="tl-kartu">
            <h2>Rubrik dan penulis</h2>
            <label className="tl-label">Rubrik (wajib)
              <select value={d.category} disabled={kunciInput} onChange={(e) => set('category', e.target.value)}>
                <option value="">Pilih rubrik…</option>
                {rubrik.map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </label>
            <label className="tl-label">Topik (opsional)
              <input type="text" placeholder="Misal: Infrastruktur Langkat" value={d.topic} disabled={kunciInput}
                onChange={(e) => set('topic', e.target.value)} />
            </label>
            <label className="tl-label">Sumber (opsional)
              <input type="text" placeholder="Sumber berita, wawancara, atau rilis" value={d.source} disabled={kunciInput}
                onChange={(e) => set('source', e.target.value)} />
            </label>
            <label className="tl-label">Penulis
              <input type="text" placeholder="Nama penulis" value={d.author_name} disabled={kunciInput}
                onChange={(e) => set('author_name', e.target.value)} />
            </label>
          </section>

          <section className="tl-kartu">
            <h2>Tag</h2>
            <div className="tl-baris-input">
              <input type="text" placeholder="Ketik lalu tekan Enter" value={tagInput} disabled={kunciInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ',') {
                    e.preventDefault();
                    tambahTag(tagInput);
                    setTagInput('');
                  }
                }} />
              <button type="button" className="btn btn-utama btn-kecil" disabled={kunciInput}
                onClick={() => { tambahTag(tagInput); setTagInput(''); }}>Tambah</button>
            </div>
            <div className="tl-chips">
              {d.tags.map((t, i) => (
                <span key={t} className="tl-chip">#{t}
                  <button type="button" aria-label="Hapus tag" onClick={() => hapusTag(i)}>×</button>
                </span>
              ))}
            </div>
          </section>

          <section className="tl-kartu">
            <h2>Ringkasan dan SEO</h2>
            <label className="tl-label">Deskripsi singkat (wajib saat diajukan, maks 140)
              <textarea rows={3} maxLength={140} placeholder="Ringkasan untuk kartu beranda dan hasil pencarian"
                value={d.description} disabled={kunciInput} onChange={(e) => set('description', e.target.value)} />
            </label>
            <p className="tl-hitung">{140 - d.description.length} karakter tersisa</p>
            <label className="tl-label">Judul SEO (opsional)
              <input type="text" maxLength={70} value={d.meta_title} disabled={kunciInput}
                onChange={(e) => set('meta_title', e.target.value)} />
            </label>
            <label className="tl-label">Deskripsi SEO (opsional)
              <textarea rows={2} maxLength={160} value={d.meta_description} disabled={kunciInput}
                onChange={(e) => set('meta_description', e.target.value)} />
            </label>
          </section>

          <section className="tl-kartu">
            <h2>Berita terkait</h2>
            <div className="tl-baris-input">
              <select value={relatedPilih} disabled={kunciInput} onChange={(e) => setRelatedPilih(e.target.value)}>
                <option value="">Pilih berita…</option>
                {terbitList.map((a) =>
                  <option key={a.id} value={String(a.id)}>{a.title}</option>)}
              </select>
              <button type="button" className="btn btn-utama btn-kecil" disabled={kunciInput} onClick={tambahTerkait}>Tambah</button>
            </div>
            <div className="tl-chips">
              {d.related_ids.map((id, i) => {
                const a = terbitList.find((x) => String(x.id) === String(id));
                return (
                  <span key={id} className="tl-chip">{a ? a.title : 'Artikel #' + id}
                    <button type="button" aria-label="Hapus" onClick={() => hapusTerkait(i)}>×</button>
                  </span>
                );
              })}
            </div>
          </section>

          {kolomPin && (
            <section className="tl-kartu">
              <h2>PIN (direktur)</h2>
              <label className="tl-cek">
                <input type="checkbox" checked={d.is_pin} disabled={kunciInput}
                  onChange={(e) => set('is_pin', e.target.checked)} /> Jadikan PIN
              </label>
              <label className="tl-label">Jenis PIN
                <select value={d.pin_kunci} disabled={kunciInput || !d.is_pin} onChange={(e) => set('pin_kunci', e.target.value)}>
                  <option value="">Pilih jenis…</option>
                  <option value="pembangunan">Pantau Pembangunan</option>
                  <option value="laporan">Laporan Rakyat</option>
                </select>
              </label>
            </section>
          )}

          <section className="tl-kartu">
            <h2>Pengaturan</h2>
            <label className="tl-cek">
              <input type="checkbox" checked={d.allow_comment} disabled={kunciInput}
                onChange={(e) => set('allow_comment', e.target.checked)} /> Izinkan komentar
            </label>
            <label className="tl-cek">
              <input type="checkbox" checked={d.show_on_home} disabled={kunciInput}
                onChange={(e) => set('show_on_home', e.target.checked)} /> Tampilkan di beranda
            </label>
            <p className="tl-info">Jadwal terbit dan hak jawab diatur redaksi saat penerbitan.</p>
          </section>
        </aside>
      </main>

      <div className="tl-bawah">
        <span className="tl-info">{autosave}</span>
        <div className="tl-tombol">
          <button type="button" className="btn btn-tutup btn-kecil" onClick={bukaPratinjau} disabled={kunciInput}>Pratinjau</button>
          <button type="button" className="btn btn-tutup btn-kecil" onClick={aksiSimpanDraf} disabled={kunciInput}>Simpan draf</button>
          <button type="button" className="btn btn-utama btn-kecil" onClick={aksiAjukan} disabled={kunciInput}>Ajukan ke redaksi</button>
        </div>
      </div>

      {modal === 'pratinjau' && (
        <div className="tl-modal" onClick={(e) => { if (e.target === e.currentTarget) setModal(null); }}>
          <div className="tl-modal-kartu">
            <div className="tl-modal-atas">
              <b>Pratinjau</b>
              <button type="button" className="btn btn-tutup btn-kecil" onClick={() => setModal(null)}>Tutup</button>
            </div>
            <div dangerouslySetInnerHTML={{ __html: pratinjauHtml }} />
          </div>
        </div>
      )}

      {modal === 'bacajuga' && (
        <div className="tl-modal" onClick={(e) => { if (e.target === e.currentTarget) setModal(null); }}>
          <div className="tl-modal-kartu">
            <div className="tl-modal-atas">
              <b>Pilih berita untuk "Baca juga"</b>
              <button type="button" className="btn btn-tutup btn-kecil" onClick={() => setModal(null)}>Tutup</button>
            </div>
            <div className="tl-bj-daftar">
              {terbitList.length === 0 && <p className="tl-info">Belum ada berita terbit untuk ditautkan.</p>}
              {terbitList.map((a) => (
                <button key={a.id} type="button" className="tl-bj-item" onClick={() => pilihBacaJuga(a.id)}>
                  {a.cover_url ? <img src={a.cover_url} alt="" loading="lazy" /> : <span className="tl-bj-kosong" />}
                  <span>{a.title}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className={'tl-toast' + (toast.teks ? ' on ' + toast.jenis : '')} role="status" aria-live="polite">
        {toast.teks}
      </div>
    </div>
  );
}
