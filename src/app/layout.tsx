import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "LeadRescue AI — Summit Air Solutions | Lead Recovery & Scheduling",
  description:
    "Lead recovery and appointment automation SaaS demo for US home-service businesses (Summit Air Solutions HVAC).",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900">{children}</body>
    </html>
  );
}
