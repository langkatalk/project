/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  trailingSlash: false,

  async rewrites() {
    return [
      {
        source: '/supabase/:path*',
        destination: 'https://wzobvwdsnhnuvcbtalpa.supabase.co/:path*',
      },
    ];
  },

  // Link lama tetap jalan
  async redirects() {
    return [
      { source: '/redaksi.html', destination: '/redaksi', permanent: true },
      { source: '/baca.html', has: [{ type: 'query', key: 's', value: '(?<slug>.+)' }], destination: '/baca/:slug', permanent: true },
      { source: '/index.html', has: [{ type: 'query', key: 'kategori', value: '(?<nama>.+)' }], destination: '/kategori/:nama', permanent: true },
      { source: '/index.html', destination: '/', permanent: true },
      { source: '/baca.html', destination: '/', permanent: false },
    ];
  },

  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
      {
        source: '/supabase/:path*',
        headers: [{ key: 'Cache-Control', value: 'no-store' }],
      },
    ];
  },
};

export default nextConfig;
