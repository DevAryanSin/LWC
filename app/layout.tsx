import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import "./card.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "GDGOC Milestone Card",
  description:
    "Create your personalized GDG on Campus milestone card and share your Learn with Communities achievement.",
  applicationName: "GDGOC Milestone Card",
  keywords: [
    "GDG on Campus",
    "GDGOC",
    "Learn with Communities",
    "milestone card",
    "Google Developer Groups",
  ],
  openGraph: {
    title: "GDGOC Milestone Card",
    description:
      "Congratulations! Create and share your personalized Gold or Diamond milestone card.",
    type: "website",
  },
  icons: {
    icon: "/logo.svg",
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
      <body>{children}</body>
    </html>
  );
}
