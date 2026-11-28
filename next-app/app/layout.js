export const metadata = {
  title: 'Langkatalk',
  description: 'Menghubungkan Cerita Langkat',
};

export default function RootLayout({ children }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
