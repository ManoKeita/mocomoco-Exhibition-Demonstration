/** @type {import('next').NextConfig} */
const BACKEND = process.env.BACKEND_ORIGIN || "http://127.0.0.1:8000";

const nextConfig = {
  reactStrictMode: true,
  // 本番ビルドのブラウザ向け sourcemap を無効化。
  // sourcemap には内部 service ID (openai/anthropic 等) や module path が
  // 露出するため、来場者側 DevTools での流出経路を 1 つ潰す目的。
  productionBrowserSourceMaps: false,
  async rewrites() {
    return [
      // /api/compare 等
      { source: "/api/:path*", destination: `${BACKEND}/api/:path*` },
      // backend の /health は /api 配下ではないため別途プロキシ
      { source: "/health", destination: `${BACKEND}/health` },
    ];
  },
};

export default nextConfig;
