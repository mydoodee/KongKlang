import type { Metadata, Viewport } from "next";
import { Anuphan } from "next/font/google";
import "./globals.css";

const anuphan = Anuphan({
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-anuphan",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "KongKlang (กองกลาง) — รวมเงิน ใช้ร่วมกัน ตรวจสอบได้",
    template: "%s | KongKlang",
  },
  description:
    "ระบบบริหารเงินกองกลางและค่าใช้จ่ายร่วม สำหรับกลุ่มเพื่อน ครอบครัว กิจกรรม แผนก บริษัท และองค์กร",
  applicationName: "KongKlang",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#FFF9FA",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="th" className={anuphan.variable}>
      <body className="min-h-dvh bg-[#FFF9FA] text-[#382D32] antialiased">
        {children}
      </body>
    </html>
  );
}
