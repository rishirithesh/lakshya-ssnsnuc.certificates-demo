const path = require("path");

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  output: "standalone",
  images: {
    remotePatterns: [
      {
        protocol: "http",
        hostname: "localhost",
      },
      {
        protocol: "http",
        hostname: "127.0.0.1",
      },
    ],
  },
  async rewrites() {
    // In Docker Compose the backend service is reachable at 'backend:8000'.
    // Prefer an explicit env var but fall back to the Docker service hostname
    // instead of localhost so the dev server inside the frontend container
    // correctly proxies to the backend container.
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || process.env.API_INTERNAL || "http://127.0.0.1:8000";
    return [
      {
        source: "/api/:path*",
        destination: `${apiUrl}/api/:path*`,
      },
      {
        source: "/static/:path*",
        destination: `${apiUrl}/static/:path*`,
      },
    ];
  },
  // When using Turbopack the root directory may be inferred as the `app/`
  // folder which prevents resolving the `next` package. Force the root
  // to the project frontend folder so node_modules and `next` are found.
  turbopack: {
    root: path.resolve(__dirname),
  },
};

module.exports = nextConfig;
