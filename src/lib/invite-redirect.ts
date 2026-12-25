export function extractInviteToken(
  inviteParam?: string,
  nextParam?: string
): string | null {
  if (typeof inviteParam === "string" && inviteParam.trim().length > 0) {
    return inviteParam.trim();
  }
  if (typeof nextParam === "string") {
    const match = nextParam.match(/^\/invite\/([^/?#]+)/);
    if (match?.[1]) {
      try {
        const decoded = decodeURIComponent(match[1]).trim();
        return decoded.length > 0 ? decoded : null;
      } catch {
        return match[1].trim() || null;
      }
    }
  }
  return null;
}

export function getJoinedDestination(joined: {
  organizationId: string;
  organizationType?: string | null;
  fundId?: string | null;
}): string {
  if (joined.fundId) {
    return `/funds/${joined.fundId}/overview`;
  }
  if (joined.organizationType === "ORGANIZATION") {
    return `/organizations/${joined.organizationId}/overview`;
  }
  return `/groups/${joined.organizationId}`;
}
