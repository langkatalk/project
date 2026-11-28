// js/domain-utama.js
// Pengunjung dan mesin pencari yang membuka alamat vercel.app dialihkan ke alamat utama.
(function () {
  'use strict';
  var UTAMA = 'https://langkatalk.my.id';
  if (!/\.vercel\.app$/i.test(location.hostname)) return;

  var robots = document.createElement('meta');
  robots.name = 'robots';
  robots.content = 'noindex, nofollow';
  document.head.appendChild(robots);

  location.replace(UTAMA + location.pathname + location.search + location.hash);
})();
