/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    domains: ['localhost'],
  },
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: 'http://localhost:8080/api/:path*',
      },
      // Optionally, add this if you want static files from backend
      // {
      //   source: '/static/:path*',
      //   destination: 'http://localhost:8080/static/:path*',
      // },
    ];
  },
};

module.exports = nextConfig; 