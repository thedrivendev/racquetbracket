import type { Metadata } from "next";
import { Exo_2, Orbitron } from "next/font/google";
import localFont from "next/font/local";
import { Nav } from "@/components/nav";
import { RetroFloor } from "@/components/retro-floor";
import "./globals.css";

const exo = Exo_2({ variable: "--font-exo", subsets: ["latin"] });
const orbitron = Orbitron({ variable: "--font-orbitron", subsets: ["latin"], weight: ["500", "700", "900"] });
const nasalization = localFont({ src: "./fonts/nasalization-rg.otf", variable: "--font-nasalization", display: "swap" });

export const metadata: Metadata = {
  title: "RacquetBracket",
  description: "Tennis court brackets with randomized court assignments and SMS notifications.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${exo.variable} ${orbitron.variable} ${nasalization.variable} antialiased`}>
      <body className="flex min-h-dvh flex-col font-sans" suppressHydrationWarning>
        <RetroFloor />
        <Nav />
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-24 pt-6 sm:px-6">{children}</main>
      </body>
    </html>
  );
}
