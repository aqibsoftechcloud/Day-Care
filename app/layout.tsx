import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { getPublicSiteBaseUrl, SITE_NAME } from "@/lib/public/seo";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const siteBaseUrl = getPublicSiteBaseUrl();

export const metadata: Metadata = {
  // Resolves relative canonical/Open Graph URLs against the production domain when NEXT_PUBLIC_SITE_URL is set.
  ...(siteBaseUrl ? { metadataBase: new URL(siteBaseUrl) } : {}),
  applicationName: SITE_NAME,
  title: SITE_NAME,
  description: "MediyaHealth connects patients with trusted hospitals and specialists for safe, affordable same-day surgical care.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
