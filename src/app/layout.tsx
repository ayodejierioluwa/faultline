import type { Metadata } from "next";
import { headers } from "next/headers";
import "./globals.css";

export const metadata: Metadata = {
  title: "Faultline — Interactive Incident Replay & Living Runbook OS",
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
    <html lang="en" className="dark">
      <body
        data-csp-nonce={nonce ? "active" : "none"}
        className="min-h-screen bg-[#090D16] text-slate-100 selection:bg-cyan-500/30 selection:text-cyan-100"
      >
        {children}
      </body>
    </html>
  );
}

