import type { Metadata } from "next";
import localFont from "next/font/local";
import { Suspense } from "react";
import Footer from "@/components/Footer";
import PostHogProvider from "@/components/PostHogProvider";
import "./globals.css";

// Kept in the project so a build never depends on reaching Google Fonts.
const montserrat = localFont({ src: "./fonts/montserrat.woff2", weight: "100 900" });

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
      <body className="min-h-full">
        <Suspense>
          <PostHogProvider>{children}</PostHogProvider>
        </Suspense>
        <Footer />
      </body>
    </html>
  );
}
