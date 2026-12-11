import * as React from "react";
import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { AuthProvider } from "@/lib/auth-context";
import { MotionProvider } from "@/components/ui/motion/MotionProvider";
import { AgentationToolbar } from "@/components/dev/AgentationToolbar";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: "#6366F1",
};

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "DreamX — Outcome-Accountable Career Network",
  description:
    "India's outcome-accountable career success marketplace. AI-matched 1:1 mentorship, Resume X-Ray, and 48-hour IST deliverable SLAs.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${inter.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <head>
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200"
        />
      </head>
      <body className="min-h-full flex flex-col bg-[#FCFCFD] text-[#0F172A] font-sans overflow-x-hidden selection:bg-[#E6E4FE] selection:text-[#0F172A]">
        <MotionProvider>
          <AuthProvider>
            <React.Suspense fallback={null}>
              <Header />
            </React.Suspense>
            <main className="flex-1 w-full flex flex-col">
              {children}
            </main>
            <React.Suspense fallback={null}>
              <Footer />
            </React.Suspense>
            {process.env.NODE_ENV === "development" && <AgentationToolbar />}
          </AuthProvider>
        </MotionProvider>
      </body>
    </html>
  );
}
