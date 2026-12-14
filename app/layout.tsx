import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";
import "./card.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "GDG on Campus Galgotias University · Milestone Card",
  description:
    "Create your personalized GDG on Campus Galgotias University milestone card and share your Learn with Communities achievement.",
  applicationName: "GDG on Campus Galgotias University",
  keywords: [
    "GDG on Campus Galgotias University",
    "GDG on Campus",
    "Galgotias University",
    "GDGOC",
    "Learn with Communities",
    "milestone card",
    "Google Developer Groups",
  ],
  openGraph: {
    title: "GDG on Campus Galgotias University · Milestone Card",
    description:
      "Congratulations! Create and share your personalized Gold or Diamond milestone card.",
    type: "website",
  },
  icons: {
    icon: "/gdgoc-icon.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#ffffff",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={inter.variable}>
      <body>
        {children}
        <Analytics />
      </body>
    </html>
  );
}
