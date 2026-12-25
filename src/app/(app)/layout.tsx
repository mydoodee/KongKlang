import { AppShell } from "@/components/layout/app-shell";
import { requirePageUser } from "@/modules/auth/auth.guard";

export const dynamic = "force-dynamic";

export default async function ProtectedAppLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const user = await requirePageUser();

  return <AppShell user={user}>{children}</AppShell>;
}
