import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ScoreStudio",
  description:
    "Interactive music score viewer and annotation platform. Powered by Verovio.",
  icons: {
    icon: "/favicon.ico",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
