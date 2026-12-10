import type { Metadata, Viewport } from "next";
import "./globals.css";
import Kabuk from "@/components/Kabuk";

export const metadata: Metadata = {
  title: "Başak Kırbaş · Eğitim Koçluğu",
  description: "Kişisel eğitim koçluğu ve öğrenci takip platformu",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#13294B" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="tr">
      <body><Kabuk>{children}</Kabuk></body>
    </html>
  );
}
