import "dotenv/config";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { userProfiles, users } from "@/db/schema";
import { hashPassword } from "@/modules/auth/password";

async function seed(): Promise<void> {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Refusing to run development seed script in production.");
  }

  const db = getDb();
  const demoEmail = "demo@kongklang.local";
  const existing = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, demoEmail))
    .limit(1);

  if (existing.length > 0) {
    console.info("[seed] Development demo user already exists:", demoEmail);
    return;
  }

  const passwordHash = await hashPassword("KongKlang2026");

  await db.transaction(async (tx) => {
    const inserted = await tx
      .insert(users)
      .values({
        email: demoEmail,
        passwordHash,
        emailVerifiedAt: new Date(),
        status: "ACTIVE",
      })
      .returning({ id: users.id });

    const userId = inserted[0]?.id;
    if (!userId) {
      throw new Error("Failed to seed demo user");
    }

    await tx.insert(userProfiles).values({
      userId,
      displayName: "มินตรา (บัญชีทดสอบ)",
      locale: "th",
      timezone: "Asia/Bangkok",
    });
  });

  console.info("[seed] Created development demo user:", demoEmail);
}

seed()
  .then(() => {
    process.exit(0);
  })
  .catch((error: unknown) => {
    console.error("[seed] Seed failed:", error);
    process.exit(1);
  });
