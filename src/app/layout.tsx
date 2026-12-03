import type { Metadata } from "next";
import "./globals.css";
import { ToastProvider } from "@/components/ToastProvider";

export const metadata: Metadata = {
  title: "LeadRescue AI — Summit Air Solutions | AI Lead Recovery & Automation",
  description:
    "Enterprise AI lead management, qualification, follow-up automation, and appointment scheduling platform for Summit Air Solutions HVAC.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Sora:wght@500;600;700&family=Space+Grotesk:wght@500;600;700&display=swap"
        />
      </head>
      <body className="min-h-dvh bg-[#050914] text-slate-100 antialiased selection:bg-cyan-400/25 selection:text-cyan-100">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
