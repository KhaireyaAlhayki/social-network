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
      {
        source: '/posts',
        destination: 'http://localhost:8080/api/posts',
      },
      {
        source: '/posts/:path*',
        destination: 'http://localhost:8080/api/posts/:path*',
      },
    ];
  },
};

module.exports = nextConfig; 