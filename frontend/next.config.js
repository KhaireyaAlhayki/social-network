/** @type {import('next').NextConfig} */
const backendOrigin = process.env.BACKEND_ORIGIN || 'http://localhost:8080';
const nextConfig = {
  typescript: {
    // Allow Docker build to proceed even if there are type errors
    ignoreBuildErrors: process.env.NEXT_IGNORE_BUILD_ERRORS === '1',
  },
  images: {
    domains: ['localhost'],
  },
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: `${backendOrigin}/api/:path*`,
      },
      // Optionally, add this if you want static files from backend
      // {
      //   source: '/static/:path*',
      //   destination: `${backendOrigin}/static/:path*`,
      // },
    ];
  },
};

module.exports = nextConfig; 