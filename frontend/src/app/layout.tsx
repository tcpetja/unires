import type { Metadata } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { ToastProvider } from "@/components/ToastProvider";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  title: "UniRes — Verified Student Accommodation Across South Africa",
  description:
    "Discover NSFAS-verified, private, and bursary-friendly university residences near TUT, UP, Wits, UJ, UL, UCT, and UKZN.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${jakarta.variable}`}>
      <body className="min-h-screen font-[family-name:var(--font-inter)] antialiased">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
