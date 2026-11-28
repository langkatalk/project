/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  trailingSlash: false,

  // Sama dengan vercel.json: /supabase/* diteruskan ke Supabase
  async rewrites() {
    return [
      {
        source: '/supabase/:path*',
        destination: 'https://wzobvwdsnhnuvcbtalpa.supabase.co/:path*',
      },
    ];
  },

  // Header keamanan sama dengan vercel.json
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
