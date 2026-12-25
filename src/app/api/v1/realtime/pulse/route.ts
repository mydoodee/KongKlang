import { and, count, eq, inArray, max } from "drizzle-orm";
import { getDb } from "@/db";
import {
  contributions,
  expenses,
  fundMembers,
  funds,
  notifications,
  organizationMembers,
  settlements,
  transactions,
} from "@/db/schema";
import { toErrorResponse } from "@/lib/errors";
import { getRequestMeta, jsonOk } from "@/lib/http";
import { requireApiUser } from "@/modules/auth/auth.guard";
import { createPermissionService } from "@/modules/memberships/permission.service";
import { PERMISSIONS } from "@/modules/memberships/rbac.constants";

export const dynamic = "force-dynamic";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Lightweight Realtime Pulse endpoint (Section 4.9).
 * Signals clients when authoritative DB data changed so they refresh from PostgreSQL.
 */
export async function GET(request: Request) {
  const meta = getRequestMeta(request);
  try {
    const user = await requireApiUser(request);
    const db = getDb();
    const url = new URL(request.url);
    const rawFundId = url.searchParams.get("fundId");
    const fundId = rawFundId && UUID_REGEX.test(rawFundId) ? rawFundId : null;

    const [notifSummary] = await db
      .select({
        unreadCount: count(),
        latestAt: max(notifications.createdAt),
      })
      .from(notifications)
      .where(
        and(
          eq(notifications.recipientUserId, user.id),
          eq(notifications.isRead, false)
        )
      );

    const [allNotifLatest] = await db
      .select({ latestAt: max(notifications.createdAt) })
      .from(notifications)
      .where(eq(notifications.recipientUserId, user.id));

    let scopeVersion = `n:${allNotifLatest?.latestAt?.getTime() ?? 0}`;

    if (fundId) {
      const hasAccess = await createPermissionService()
        .assertFundPermission(user.id, fundId, PERMISSIONS.FUND_VIEW)
        .then(() => true)
        .catch(() => false);

      if (hasAccess) {
        const [txAgg, contribAgg, expAgg, settleAgg, memberAgg, fundAgg] =
          await Promise.all([
            db
              .select({ c: count(), m: max(transactions.postedAt) })
              .from(transactions)
              .where(eq(transactions.fundId, fundId)),
            db
              .select({ c: count(), m: max(contributions.updatedAt) })
              .from(contributions)
              .where(eq(contributions.fundId, fundId)),
            db
              .select({ c: count(), m: max(expenses.updatedAt) })
              .from(expenses)
              .where(eq(expenses.fundId, fundId)),
            db
              .select({ c: count(), m: max(settlements.updatedAt) })
              .from(settlements)
              .where(eq(settlements.fundId, fundId)),
            db
              .select({ c: count(), m: max(fundMembers.updatedAt) })
              .from(fundMembers)
              .where(eq(fundMembers.fundId, fundId)),
            db
              .select({ u: funds.updatedAt, s: funds.status })
              .from(funds)
              .where(eq(funds.id, fundId))
              .limit(1),
          ]);

        scopeVersion = [
          `f:${fundAgg[0]?.s ?? ""}:${fundAgg[0]?.u?.getTime() ?? 0}`,
          `t:${txAgg[0]?.c ?? 0}:${txAgg[0]?.m?.getTime() ?? 0}`,
          `c:${contribAgg[0]?.c ?? 0}:${contribAgg[0]?.m?.getTime() ?? 0}`,
          `e:${expAgg[0]?.c ?? 0}:${expAgg[0]?.m?.getTime() ?? 0}`,
          `s:${settleAgg[0]?.c ?? 0}:${settleAgg[0]?.m?.getTime() ?? 0}`,
          `m:${memberAgg[0]?.c ?? 0}:${memberAgg[0]?.m?.getTime() ?? 0}`,
        ].join("|");
      }
    } else {
      // Dashboard / Groups / Funds list scope
      const orgRows = await db
        .select({ organizationId: organizationMembers.organizationId })
        .from(organizationMembers)
        .where(
          and(
            eq(organizationMembers.userId, user.id),
            eq(organizationMembers.status, "ACTIVE")
          )
        );
      const orgIds = orgRows.map((o) => o.organizationId);
      if (orgIds.length > 0) {
        const [txAgg, fundAgg] = await Promise.all([
          db
            .select({ c: count(), m: max(transactions.postedAt) })
            .from(transactions)
            .where(inArray(transactions.organizationId, orgIds)),
          db
            .select({ c: count(), m: max(funds.updatedAt) })
            .from(funds)
            .where(inArray(funds.organizationId, orgIds)),
        ]);
        scopeVersion = [
          `o:${orgIds.length}`,
          `f:${fundAgg[0]?.c ?? 0}:${fundAgg[0]?.m?.getTime() ?? 0}`,
          `t:${txAgg[0]?.c ?? 0}:${txAgg[0]?.m?.getTime() ?? 0}`,
          `n:${allNotifLatest?.latestAt?.getTime() ?? 0}`,
        ].join("|");
      }
    }

    return jsonOk({
      unreadCount: Number(notifSummary?.unreadCount ?? 0),
      version: scopeVersion,
      serverTime: new Date().toISOString(),
    });
  } catch (error) {
    return toErrorResponse(error, meta.requestId);
  }
}
