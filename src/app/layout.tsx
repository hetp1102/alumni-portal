import type { Metadata, Viewport } from "next";
import "./globals.css";
import { SwRegister } from "@/components/sw-register";

export const metadata: Metadata = {
  title: { default: "Alumni Portal", template: "%s · Alumni Portal" },
  description: "Book mock interviews with verified alumni and track job referrals in one place.",
  applicationName: "Alumni Portal",
  appleWebApp: { capable: true, title: "Alumni Portal", statusBarStyle: "default" },
};

export const viewport: Viewport = { themeColor: "#4338ca", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-slate-50 text-slate-900 antialiased">
        {children}
        <SwRegister />
      </body>
    </html>
  );
}
