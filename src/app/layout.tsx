import "./globals.css";
import type { Viewport } from "next";
import { Lato, Petit_Formal_Script, Roboto_Slab } from "next/font/google";

// next/font downloads these at build time and serves them from this app,
// so the browser never contacts Google.
const slab = Roboto_Slab({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-slab", display: "swap" });
const lato = Lato({ subsets: ["latin"], weight: ["400", "700", "900"], variable: "--font-lato", display: "swap" });
// Decorative only, never for important text, so it loads lazily.
const flourish = Petit_Formal_Script({ subsets: ["latin"], weight: "400", variable: "--font-flourish", display: "swap", preload: false });

export const metadata = { title: "Gourmet Pizza AI" };
export const viewport: Viewport = { themeColor: "#2B2620" };

function DemoBanner() {
  return <div className="bg-amber-300 py-2.5 text-center text-sm font-bold text-stone-900">
    DEMO — unverified sample data
  </div>;
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en" className={`${slab.variable} ${lato.variable} ${flourish.variable}`}>
    <body className="min-h-screen font-sans text-ink antialiased">
      <DemoBanner />
      <main className="mx-auto max-w-3xl px-6 py-16 sm:py-24 has-[.tool-console]:max-w-6xl has-[.tool-console]:py-8 has-[.dashboard]:max-w-none has-[.dashboard]:p-0 has-[.practice]:max-w-6xl has-[.practice]:px-4 has-[.practice]:py-5 sm:has-[.practice]:px-6 sm:has-[.practice]:py-8">{children}</main>
    </body>
  </html>;
}
