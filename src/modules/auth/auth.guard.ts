import { cache } from "react";
import { redirect } from "next/navigation";
import { UnauthorizedError } from "@/lib/errors";
import { createAuthService, type PublicUser } from "@/modules/auth/auth.service";
import { readSessionToken } from "@/modules/auth/session";

const getCachedPageUser = cache(async (): Promise<PublicUser | null> => {
  const rawToken = await readSessionToken();
  if (!rawToken) {
    return null;
  }
  const authService = createAuthService();
  return authService.getSessionUser(rawToken);
});

export async function getCurrentUser(
  request?: Request
): Promise<PublicUser | null> {
  if (!request) {
    return getCachedPageUser();
  }
  const rawToken = await readSessionToken(request);
  if (!rawToken) {
    return null;
  }
  const authService = createAuthService();
  return authService.getSessionUser(rawToken);
}

export async function requireApiUser(request: Request): Promise<PublicUser> {
  const user = await getCurrentUser(request);
  if (!user) {
    throw new UnauthorizedError("กรุณาเข้าสู่ระบบก่อนดำเนินการ");
  }
  return user;
}

export async function requirePageUser(): Promise<PublicUser> {
  const user = await getCachedPageUser();
  if (!user) {
    redirect("/login");
  }
  return user;
}
