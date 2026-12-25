import Link from "next/link";
import { BrandLogo } from "@/components/layout/brand-logo";

export default function AuthLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="flex min-h-dvh flex-col bg-[#FFF9FA] px-4 py-8 sm:justify-center sm:py-12">
      <div className="mx-auto w-full max-w-md">
        <div className="mb-6 flex justify-center">
          <Link href="/" aria-label="KongKlang หน้าหลัก">
            <BrandLogo />
          </Link>
        </div>
        {children}
      </div>
    </div>
  );
}
