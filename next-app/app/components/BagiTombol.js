'use client';

export default function BagiTombol({ judul }) {
  function bagi() {
    const url = window.location.href;
    if (navigator.share) {
      navigator.share({ title: judul, url }).catch(() => {});
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(url).then(() => alert('Tautan disalin'));
    }
  }
  return <button type="button" className="pc-bagi" onClick={bagi}>Bagikan halaman ini</button>;
}
