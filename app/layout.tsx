import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Providers } from "./providers";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Silicon Jesus POS",
  description: "Coinbase Business POS PWA",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "POS",
  },
  icons: {
    icon: "/siliconjesus_logo.png",
    apple: "/siliconjesus_logo.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: "#0052FF",
};

// Floating logo positions - spread across the entire background
const floatingLogos = [
  { top: '5%', left: '5%', size: 90, delay: 0, duration: 12 },
  { top: '10%', left: '75%', size: 70, delay: 2, duration: 15 },
  { top: '25%', left: '10%', size: 60, delay: 1, duration: 10 },
  { top: '40%', left: '80%', size: 80, delay: 3, duration: 14 },
  { top: '60%', left: '5%', size: 75, delay: 0.5, duration: 11 },
  { top: '15%', left: '88%', size: 55, delay: 4, duration: 13 },
  { top: '75%', left: '8%', size: 65, delay: 1.5, duration: 16 },
  { top: '50%', left: '85%', size: 50, delay: 2.5, duration: 12 },
  { top: '85%', left: '78%', size: 85, delay: 0.8, duration: 14 },
  { top: '30%', left: '90%', size: 60, delay: 3.5, duration: 11 },
  { top: '70%', left: '82%', size: 55, delay: 1.2, duration: 15 },
  { top: '90%', left: '3%', size: 70, delay: 2.8, duration: 13 },
  { top: '45%', left: '2%', size: 65, delay: 4.5, duration: 10 },
];

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-[#001a4d] text-white h-screen w-screen overflow-hidden`}
      >
        {/* Abstract Background for Desktop ONLY - hidden on mobile */}
        <div className="fixed inset-0 overflow-hidden pointer-events-none hidden md:block">
          {/* Deep gradient base */}
          <div className="absolute inset-0 bg-gradient-to-br from-[#001a4d] via-[#002b80] to-[#001a4d]" />
          
          {/* Animated gradient orbs */}
          <div className="absolute top-[-20%] left-[-10%] w-[60vw] h-[60vw] rounded-full bg-[#0052FF]/30 blur-[100px] animate-pulse" style={{ animationDuration: '8s' }} />
          <div className="absolute bottom-[-30%] right-[-20%] w-[70vw] h-[70vw] rounded-full bg-[#0066FF]/20 blur-[120px] animate-pulse" style={{ animationDuration: '12s', animationDelay: '2s' }} />
          <div className="absolute top-[40%] left-[60%] w-[40vw] h-[40vw] rounded-full bg-[#3385FF]/15 blur-[80px] animate-pulse" style={{ animationDuration: '10s', animationDelay: '4s' }} />
          
          {/* Grid pattern overlay */}
          <div 
            className="absolute inset-0 opacity-[0.02]"
            style={{
              backgroundImage: `
                linear-gradient(rgba(255,255,255,0.1) 1px, transparent 1px),
                linear-gradient(90deg, rgba(255,255,255,0.1) 1px, transparent 1px)
              `,
              backgroundSize: '60px 60px'
            }}
          />
          
          {/* Floating Silicon Jesus logos - desktop only */}
          {floatingLogos.map((logo, i) => (
            <div
              key={i}
              style={{
                position: 'absolute',
                top: logo.top,
                left: logo.left,
                width: logo.size,
                height: logo.size,
                opacity: 0.35 + (i % 4) * 0.08,
                zIndex: 1,
                animation: `float${(i % 5) + 1} ${logo.duration}s ease-in-out infinite`,
                animationDelay: `${logo.delay}s`,
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/siliconjesus_logo2.png"
                alt=""
                style={{ 
                  width: '100%',
                  height: '100%',
                  objectFit: 'contain',
                  filter: 'brightness(1.1) drop-shadow(0 0 10px rgba(255,255,255,0.2))'
                }}
              />
            </div>
          ))}
          
          {/* Coinbase-style accent lines */}
          <div className="absolute top-0 left-[20%] w-px h-[30vh] bg-gradient-to-b from-transparent via-white/10 to-transparent" />
          <div className="absolute top-[40%] right-[25%] w-px h-[40vh] bg-gradient-to-b from-transparent via-white/5 to-transparent" />
          <div className="absolute bottom-0 left-[70%] w-px h-[25vh] bg-gradient-to-t from-transparent via-white/10 to-transparent" />
        </div>

        <Providers>
          {/* Phone frame container - full screen on mobile, centered phone frame on desktop */}
          <div className="h-full w-full flex items-center justify-center md:p-8">
            <main className="h-full w-full max-w-full md:max-w-md bg-[#0052FF] relative flex flex-col md:rounded-[2.5rem] md:shadow-2xl md:shadow-black/50 md:border md:border-white/10 md:max-h-[90vh] overflow-hidden">
              {/* Subtle inner glow for depth on desktop */}
              <div className="hidden md:block absolute inset-0 rounded-[2.5rem] pointer-events-none shadow-[inset_0_0_60px_rgba(255,255,255,0.05)]" />
              {children}
            </main>
          </div>
        </Providers>
      </body>
    </html>
  );
}
