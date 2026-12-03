'use client';

import { useRef, useState } from 'react';
import Cari from './Cari';

// Tombol pencarian melayang: bisa digeser bebas di layar. Ketuk = buka pencarian.
export default function CariMelayang() {
  const [pos, setPos] = useState(null);
  const mulai = useRef(null);
  const sudahGeser = useRef(false);

  function turunkan(e) {
    if (!e.target.closest('.cari-btn')) return;
    const rect = e.currentTarget.getBoundingClientRect();
    mulai.current = { x: e.clientX, y: e.clientY, left: rect.left, top: rect.top };
    sudahGeser.current = false;
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function geser(e) {
    if (!mulai.current) return;
    const dx = e.clientX - mulai.current.x;
    const dy = e.clientY - mulai.current.y;
    if (!sudahGeser.current && Math.hypot(dx, dy) < 6) return;
    sudahGeser.current = true;
    const lebar = e.currentTarget.offsetWidth;
    const tinggi = e.currentTarget.offsetHeight;
    const x = Math.min(Math.max(0, mulai.current.left + dx), window.innerWidth - lebar);
    const y = Math.min(Math.max(0, mulai.current.top + dy), window.innerHeight - tinggi);
    setPos({ x, y });
  }

  function lepas() {
    mulai.current = null;
  }

  function klikTangkap(e) {
    if (sudahGeser.current) {
      e.preventDefault();
      e.stopPropagation();
      sudahGeser.current = false;
    }
  }

  const gaya = pos ? { left: pos.x, top: pos.y, right: 'auto', bottom: 'auto' } : undefined;

  return (
    <div
      className="cari-melayang"
      style={gaya}
      onPointerDown={turunkan}
      onPointerMove={geser}
      onPointerUp={lepas}
      onPointerCancel={lepas}
      onClickCapture={klikTangkap}
    >
      <Cari />
    </div>
  );
}
