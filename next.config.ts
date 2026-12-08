import type { NextConfig } from "next";

const dev = process.env.NODE_ENV !== "production";

/*
 * ブラウザに守ってもらう決まり(Content-Security-Policy)。
 * - スクリプト・スタイル・フォントは、このサイトのものだけ(外部のスクリプトは動かさない)。
 * - 画像は、販売店などの外部のもの(https)も表示する。
 * - ほかのサイトの中に埋め込ませない。
 * 'unsafe-inline' は、Next.js がページに埋め込むスクリプトとスタイルのために必要。
 */
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' https: data: blob:",
  "font-src 'self'",
  `connect-src 'self'${dev ? " ws:" : ""}`,
  "object-src 'none'",
  "base-uri 'self'",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  // 種類を偽ったファイルを、ブラウザが勝手に解釈しないようにする
  { key: "X-Content-Type-Options", value: "nosniff" },
  // ほかのサイトの中に埋め込ませない(古いブラウザ向け)
  { key: "X-Frame-Options", value: "DENY" },
  // 外のサイトへ移るとき、伝えるのは「このサイトから来た」ことまで(開いていたページのURLは伝えない)
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // 使わない機能は切っておく
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
];

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    serverActions: {
      // 銘柄の写真のアップロード用(ブラウザ側で縮小してから送る。初期値は 1MB)
      bodySizeLimit: "2mb",
    },
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
