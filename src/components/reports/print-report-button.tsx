"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

export function PrintReportButton() {
  return (
    <Button size="md" onClick={() => window.print()}>
      <Printer className="h-4 w-4" aria-hidden="true" />
      พิมพ์ / บันทึกเป็น PDF
    </Button>
  );
}
