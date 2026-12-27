import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Noto_Sans, Noto_Sans_Gujarati } from "next/font/google";
import "./globals.css";

const notoSans = Noto_Sans({
  subsets: ["latin", "devanagari"],
  variable: "--font-noto-sans",
  display: "swap",
});
const notoSansGujarati = Noto_Sans_Gujarati({
  subsets: ["gujarati"],
  variable: "--font-noto-sans-gujarati",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Workforce Jobs",
    template: "%s · Workforce Jobs",
  },
  description: "Find flexible paid shifts near you. Clear pay, on time.",
  applicationName: "Workforce Jobs",
  // Explicit zone path: Next does not auto-prefix basePath on metadata URLs.
  manifest: "/work/manifest.webmanifest",
};

export const viewport: Viewport = {
  themeColor: "#1e2a78",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${notoSans.variable} ${notoSansGujarati.variable}`}>
      <body className="min-h-dvh bg-surface font-sans text-ink antialiased">{children}</body>
    </html>
  );
}
