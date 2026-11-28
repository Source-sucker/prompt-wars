import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "AirMitra - Urban Air Quality Assistant | PromptWars Challenge 06",
  description:
    "GenAI-powered assistant that helps families and communities navigate severe winter smog and urban air pollution: low-emission routines, indoor air-quality hacks and sustainable alternatives with quantified impact. Built for PromptWars Virtual Main Challenge 06.",
  keywords: [
    "AirMitra",
    "air quality",
    "AQI",
    "GRAP",
    "PM2.5",
    "GenAI",
    "Gemini",
    "PromptWars",
    "Google Antigravity",
    "Next.js",
  ],
  authors: [{ name: "AirMitra team" }],
  openGraph: {
    title: "AirMitra - Urban Air Quality Assistant",
    description:
      "Code decides, Gemini explains. Every recommendation carries its own verified impact number.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        {children}
        <Toaster />
      </body>
    </html>
  );
}
