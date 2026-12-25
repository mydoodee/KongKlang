import { describe, expect, it } from "vitest";
import {
  extractInviteToken,
  getJoinedDestination,
} from "@/lib/invite-redirect";

describe("invite-redirect helpers", () => {
  it("extracts token from explicit invite param first", () => {
    expect(extractInviteToken("tok123", "/invite/other")).toBe("tok123");
    expect(extractInviteToken("  KK-5R3VGC  ")).toBe("KK-5R3VGC");
  });

  it("falls back to extracting token from /invite/<token> next URL", () => {
    expect(extractInviteToken(undefined, "/invite/abc_123-XYZ")).toBe(
      "abc_123-XYZ"
    );
    expect(extractInviteToken("", "/invite/KK-5R3VGC?foo=1")).toBe("KK-5R3VGC");
    expect(extractInviteToken(undefined, "/dashboard")).toBeNull();
  });

  it("routes joined destinations correctly by fund / organization type", () => {
    expect(
      getJoinedDestination({
        organizationId: "org-1",
        organizationType: "ACTIVITY_GROUP",
        fundId: "fund-9",
      })
    ).toBe("/funds/fund-9/overview");

    expect(
      getJoinedDestination({
        organizationId: "org-1",
        organizationType: "ORGANIZATION",
        fundId: null,
      })
    ).toBe("/organizations/org-1/overview");

    expect(
      getJoinedDestination({
        organizationId: "org-1",
        organizationType: "ACTIVITY_GROUP",
        fundId: null,
      })
    ).toBe("/groups/org-1");
  });
});
