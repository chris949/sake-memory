import type { Metadata, Viewport } from "next";
import { BIZ_UDPGothic, Yuji_Syuku } from "next/font/google";
import { publicSiteUrl, siteUrl } from "@/lib/env";
import "./globals.css";

// 本文:読みやすさを優先したユニバーサルデザイン書体
const body = BIZ_UDPGothic({
  variable: "--font-body",
  weight: ["400", "700"],
  subsets: ["latin"],
  display: "swap",
});

// 銘柄名と見出し:酒瓶のラベルを思わせる筆文字寄りの書体
const fude = Yuji_Syuku({
  variable: "--font-fude",
  weight: "400",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "Sake Memory", template: "%s｜Sake Memory" },
  description: "飲んだ日本酒とその感想を、仲間と残していく手帖。",
  robots: { index: false, follow: false },
  // SNSなどに貼られたときのカード(銘柄のページは、それぞれの銘柄の内容で上書きする)
  // カードの画像のURLは、公開用のアドレスがあればそちらで組み立てる(メンバー用のアドレスを外に出さない)
  metadataBase: new URL(publicSiteUrl ?? siteUrl),
  openGraph: {
    type: "website",
    siteName: "Sake Memory",
    title: "Sake Memory",
    description: "飲んだ日本酒とその感想を、仲間と残していく手帖。",
    images: [{ url: "/icon.png", width: 512, height: 512, alt: "Sake Memory" }],
  },
  twitter: { card: "summary" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f3f5f4" },
    { media: "(prefers-color-scheme: dark)", color: "#0e1116" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ja" className={`${body.variable} ${fude.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
