import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "mocoVoice 比較デモ",
  description: "現場の会議・会話を組織のナレッジに変える音声認識プラットフォーム",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ja">
      <head>
        {/* Noto Sans JP (展示会会場でネットが遅い可能性を考えて preconnect) */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@400;500;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
