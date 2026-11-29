import './styles/base.css';
import './styles/feed.css';
import './styles/filter.css';
import './styles/siaga.css';
import './styles/menu-hp.css';
import './styles/baca.css';
import './styles/baca-tata.css';
import './styles/beranda-inline.css';

export const metadata = {
  metadataBase: new URL('https://langkatalk.my.id'),
  title: 'Langkatalk',
  description: 'Menghubungkan Cerita Langkat',
  icons: { icon: '/favicon.png' },
};

export default function RootLayout({ children }) {
  return (
    <html lang="id">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Sora:wght@700;800&display=swap"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
