import { describe, expect, it } from "vitest";
import { createFundSchema, updateFundSchema } from "@/modules/funds/funds.validation";
import { createInvitationSchema } from "@/modules/memberships/membership.validation";
import {
  createDepartmentSchema,
  createOrganizationSchema,
} from "@/modules/organizations/organizations.validation";
import { updateProfileSchema } from "@/modules/users/users.validation";

describe("Phase 1 Zod validation schemas", () => {
  it("validates user profile updates", () => {
    const valid = updateProfileSchema.parse({
      displayName: " มินตรา ",
      phone: "0891234567",
      locale: "th",
      timezone: "Asia/Bangkok",
    });
    expect(valid.displayName).toBe("มินตรา");
    expect(valid.phone).toBe("0891234567");

    expect(
      updateProfileSchema.safeParse({
        displayName: "A",
        locale: "th",
        timezone: "Asia/Bangkok",
      }).success
    ).toBe(false);
  });

  it("validates organization and department schemas", () => {
    const org = createOrganizationSchema.parse({
      name: "ทริปเชียงคาน",
      type: "ACTIVITY_GROUP",
      description: "",
    });
    expect(org.description).toBeNull();

    const dept = createDepartmentSchema.parse({
      name: "ฝ่ายการตลาด",
      code: "mkt_01",
    });
    expect(dept.code).toBe("MKT_01");

    expect(
      createDepartmentSchema.safeParse({ name: "ฝ่ายบัญชี", code: "bad code!" })
        .success
    ).toBe(false);
  });

  it("validates fund schema with strict NUMERIC(18,2) formatting", () => {
    const fund = createFundSchema.parse({
      organizationId: "11111111-1111-4111-8111-111111111111",
      code: "trip-01",
      name: "กองกลางเชียงคาน",
      type: "TRIP",
      mode: "SHARED_FUND",
      initialAmount: "0",
      targetAmount: "15000.5",
    });

    expect(fund.code).toBe("TRIP-01");
    expect(fund.initialAmount).toBe("0.00");
    expect(fund.targetAmount).toBe("15000.50");

    // Reject negative or > 2 decimals
    expect(
      createFundSchema.safeParse({
        organizationId: "11111111-1111-4111-8111-111111111111",
        code: "TRIP-02",
        name: "Invalid",
        targetAmount: "-100",
      }).success
    ).toBe(false);

    expect(
      updateFundSchema.safeParse({
        targetAmount: "100.123",
      }).success
    ).toBe(false);
  });

  it("validates invitation schema and blocks non-org roles", () => {
    const inv = createInvitationSchema.parse({
      email: "  Friend@Example.com ",
      roleCode: "MEMBER",
    });
    expect(inv.email).toBe("friend@example.com");

    expect(
      createInvitationSchema.safeParse({
        roleCode: "PLATFORM_ADMIN",
      }).success
    ).toBe(false);
  });
});
