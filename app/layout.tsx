import type { Metadata } from "next";
import { Nunito, Noto_Sans_Devanagari, Noto_Sans_Telugu } from "next/font/google";
import { getUiLang } from "@/lib/i18n/server";
import { htmlLang } from "@/lib/i18n";
import "./globals.css";

const nunito = Nunito({ subsets: ["latin"], variable: "--font-nunito", display: "swap" });
const telugu = Noto_Sans_Telugu({ subsets: ["telugu"], variable: "--font-noto-telugu", display: "swap" });
const devanagari = Noto_Sans_Devanagari({
  subsets: ["devanagari"],
  variable: "--font-noto-devanagari",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Sethu",
  description: "Track your child's days, find CDC sessions and chat with Manno.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const lang = await getUiLang();
  return (
    <html lang={htmlLang[lang]} className={`${nunito.variable} ${telugu.variable} ${devanagari.variable}`}>
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
