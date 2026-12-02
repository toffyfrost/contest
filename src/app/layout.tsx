import type { Metadata, Viewport } from "next";
import { Anuphan, Chonburi } from "next/font/google";
import "./globals.css";

const anuphan = Anuphan({ variable: "--font-anuphan", subsets: ["thai", "latin"], weight: ["400", "500", "600", "700"] });
const chonburi = Chonburi({ variable: "--font-chonburi", subsets: ["thai", "latin"], weight: "400" });

export const metadata: Metadata = {
  title: "ชิงช้าสวรรค์คอนเทสต์",
  description: "ระบบลงทะเบียนและให้คะแนนการประกวดการแสดง งานเลี้ยงปีใหม่",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#100d26",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="th" className={`${anuphan.variable} ${chonburi.variable} antialiased`}>
      <body>{children}</body>
    </html>
  );
}
