/** @type {import('next').NextConfig} */
// GitHub Pages 子路径部署：/real-time-fund/
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';

const nextConfig = {
  reactStrictMode: true,
  reactCompiler: true,
  output: 'export',
  ...(basePath ? { basePath, assetPrefix: basePath } : {}),
  images: {
    unoptimized: true
  }
};

module.exports = nextConfig;
