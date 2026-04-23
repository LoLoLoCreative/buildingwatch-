import type { Metadata } from "next";
import { Montserrat } from "next/font/google";
import { Suspense } from "react";
import PostHogProvider from "@/components/PostHogProvider";
import "./globals.css";

const montserrat = Montserrat({ subsets: ["latin"], weight: ["400", "500", "600", "700"] });

export const metadata: Metadata = {
  title: "BuildingPulse — NYC Housing Data",
  description: "Look up HPD violations and complaints for any NYC address",
  icons: {
    icon: [{ url: "/favicon.png", type: "image/png", sizes: "257x257" }],
    shortcut: "/favicon.png",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${montserrat.className} h-full`}>
      <body className="min-h-full" style={{ backgroundColor: "var(--bg)", color: "var(--text)" }}>
        <Suspense>
          <PostHogProvider>{children}</PostHogProvider>
        </Suspense>
      </body>
    </html>
  );
}
