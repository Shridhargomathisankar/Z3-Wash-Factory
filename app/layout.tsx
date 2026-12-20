import type { Metadata } from "next";
import { Barlow_Condensed, Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import GlobalCarBackground from "@/components/GlobalCarBackground";
import "./globals.css";

const barlowCondensed = Barlow_Condensed({
  variable: "--font-barlow",
  subsets: ["latin"],
  weight: ["600", "700", "800"],
});

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: "Z3 Wash Factory | Automotive OS by Z3 Connect",
  description:
    "AI-assisted vehicle intake diagnostics, touchless Face ID check-in, real-time bay job cards, and instant Razorpay/UPI checkout.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${barlowCondensed.variable} ${plusJakarta.variable} ${jetbrainsMono.variable} dark h-full antialiased`}
    >
      <body className="relative min-h-full bg-[#0B0D10] text-[#F5F5F7] selection:bg-[#C8A97E]/30 selection:text-[#F5F5F7]">
        <GlobalCarBackground />
        <div className="relative z-10 min-h-full">{children}</div>
      </body>
    </html>
  );
}
