export default function config(phase) {
  return {
    distDir: phase === 'phase-development-server' ? '.next-dev' : '.next',
    reactStrictMode: true,
    output: 'standalone',
    poweredByHeader: false,
    async headers() {
      return [
        {
          source: '/:path*',
          headers: [
            { key: 'X-Content-Type-Options', value: 'nosniff' },
            { key: 'X-Frame-Options', value: 'DENY' },
            { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
            {
              key: 'Content-Security-Policy',
              value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'",
            },
            { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          ],
        },
      ];
    },
    webpack(config) {
      config.resolve.alias.canvas = false;
      return config;
    },
  };
}
