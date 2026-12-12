import type { Metadata } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { headers } from "next/headers";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans"
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-mono"
});

export const metadata: Metadata = {
  title: "Faultline — Incident Replay & Living Runbook Studio",
  description:
    "Turn raw cloud logs and war-room timelines into interactive blast-radius replays and timed GameDay drills on AWS Amplify Gen 3."
};

export default async function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  const headerList = await headers();
  const nonce = headerList.get("x-nonce") ?? undefined;

  return (
    <html
      lang="en"
      className={`${plusJakarta.variable} ${jetbrainsMono.variable}`}
    >
      <body
        data-csp-nonce={nonce ? "active" : "none"}
        className="min-h-screen bg-[#F7F7F4] font-sans text-[#111110] antialiased selection:bg-[#111110] selection:text-white"
      >
        {children}
      </body>
    </html>
  );
}
