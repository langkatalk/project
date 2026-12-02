// lib/sanitize.js
// Pembersihan isi artikel di SERVER, sebelum dikirim ke browser.
// Daftar tag dan atribut sama dengan versi HTML (js/baca.js).

import sanitizeHtml from 'sanitize-html';

const TAG_BOLEH = [
  'b', 'i', 'u', 's', 'sub', 'sup', 'strong', 'em',
  'h1', 'h2', 'h3', 'h4', 'p', 'blockquote', 'ul', 'ol', 'li', 'br', 'hr',
  'a', 'img', 'figure', 'figcaption',
  'table', 'thead', 'tbody', 'tr', 'th', 'td',
  'div', 'span', 'iframe',
];

const HOST_EMBED = [
  'www.youtube.com', 'youtube.com', 'youtu.be',
  'www.tiktok.com',
  'www.instagram.com', 'instagram.com',
  'www.facebook.com', 'facebook.com',
  'platform.twitter.com',
];

function escapeHtml(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}

// Link lama dari editor: baca.html?s=slug  ->  /baca/slug
function perbaikiLinkBaca(href) {
  const m = /^baca\.html\?s=([^&#]+)/i.exec(String(href || ''));
  return m ? '/baca/' + encodeURIComponent(decodeURIComponent(m[1])) : href;
}

export function bersihkanIsi(raw) {
  const teks = String(raw || '').trim();
  if (!teks) return '';

  // Isi lama yang hanya teks biasa: dipecah per paragraf
  if (!/<[a-z][\s\S]*>/i.test(teks)) {
    return teks
      .split(/\n{2,}/)
      .filter(Boolean)
      .map((p) => '<p>' + escapeHtml(p) + '</p>')
      .join('');
  }

  return sanitizeHtml(teks, {
    allowedTags: TAG_BOLEH,
    allowedAttributes: {
      a: ['href', 'title', 'rel', 'target', 'class'],
      div: ['class'],
      span: ['class'],
      img: ['src', 'alt', 'width', 'height', 'loading', 'decoding'],
      iframe: ['src', 'width', 'height', 'allow', 'allowfullscreen', 'frameborder', 'loading', 'sandbox'],
      td: ['colspan', 'rowspan'],
      th: ['colspan', 'rowspan'],
    },
    allowedSchemes: ['http', 'https', 'mailto'],
    allowedSchemesByTag: { img: ['http', 'https'] },
    allowProtocolRelative: false,
    allowedIframeHostnames: HOST_EMBED,
    transformTags: {
      a: (tag, attribs) => {
        const href = perbaikiLinkBaca(attribs.href);
        const internal = href && href.startsWith('/');
        const hasil = { ...attribs, href };
        if (internal) {
          delete hasil.target;
        } else {
          hasil.rel = 'noopener nofollow';
          hasil.target = '_blank';
        }
        return { tagName: 'a', attribs: hasil };
      },
      img: (tag, attribs) => ({
        tagName: 'img',
        attribs: {
          ...attribs,
          loading: 'lazy',
          decoding: 'async',
          alt: attribs.alt || 'Ilustrasi berita',
        },
      }),
      iframe: (tag, attribs) => ({
        tagName: 'iframe',
        attribs: {
          ...attribs,
          loading: 'lazy',
          sandbox: 'allow-scripts allow-same-origin allow-popups',
        },
      }),
    },
  });
}

export function teksBiasa(html) {
  return String(html || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
