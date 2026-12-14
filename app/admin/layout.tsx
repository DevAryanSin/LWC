import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Admin Console · GDG on Campus Galgotias University",
  description: "Private organizer console for Learn with Communities milestone cards.",
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

export default function AdminLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
