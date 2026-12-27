import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Noto_Sans } from "next/font/google";
import "./globals.css";

// Noto Sans covers English, Gujarati and Hindi. Stage 1 adds the Gujarati and
// Hindi subsets alongside the next-intl message catalogs.
const notoSans = Noto_Sans({ subsets: ["latin"], variable: "--font-noto-sans", display: "swap" });

export const metadata: Metadata = {
  title: {
    default: "Workforce — Work when you want. Hire when you need.",
    template: "%s · Workforce",
  },
  description:
    "Verified people for your events, hotels, catering and shops — and flexible paid work when you want it.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={notoSans.variable}>
      <body className="min-h-dvh bg-surface font-sans text-ink antialiased">{children}</body>
    </html>
  );
}
