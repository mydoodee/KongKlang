import { NextResponse } from "next/server";
import { checkDatabaseConnection } from "@/db";

export const dynamic = "force-dynamic";

export async function GET(): Promise<NextResponse> {
  const db = await checkDatabaseConnection();
  const status = db.connected ? "ok" : "degraded";
  const httpStatus = db.connected ? 200 : 503;

  return NextResponse.json(
    {
      data: {
        status,
        service: "kongklang",
        phase: "3-shared-expense-approval",
        database: {
          connected: db.connected,
          latencyMs: db.latencyMs,
        },
        timestamp: new Date().toISOString(),
      },
    },
    { status: httpStatus }
  );
}
