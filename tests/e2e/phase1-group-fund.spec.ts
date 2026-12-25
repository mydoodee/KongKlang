import { expect, test } from "@playwright/test";

test.describe("Phase 1 Group, Fund, Invitation, RBAC & Tenant Isolation", () => {
  test("full lifecycle: profile, org, department, fund, invitation, role enforcement & cross-tenant IDOR block", async ({
    browser,
    baseURL,
  }) => {
    const suffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    const password = "KongKlang2026";
    const userAEmail = `p1.owner.${suffix}@kongklang.test`;
    const userBEmail = `p1.member.${suffix}@kongklang.test`;
    const userCEmail = `p1.outsider.${suffix}@kongklang.test`;

    // Context A: Organization & Fund Owner
    const ctxA = await browser.newContext({
      baseURL,
      extraHTTPHeaders: { "x-forwarded-for": `198.51.100.${Math.floor(Math.random() * 200) + 1}` },
    });
    const pageA = await ctxA.newPage();

    // 1. Register User A via API & verify profile update
    const regA = await ctxA.request.post("/api/v1/auth/register", {
      data: {
        email: userAEmail,
        password,
        displayName: "เจ้าของกลุ่ม A",
      },
    });
    expect(regA.status()).toBe(201);

    const patchProfile = await ctxA.request.patch("/api/v1/users/me", {
      data: {
        displayName: "เจ้าของกลุ่ม A (อัปเดต)",
        phone: "0812345678",
        locale: "th",
        timezone: "Asia/Bangkok",
      },
    });
    expect(patchProfile.status()).toBe(200);

    // 2. Create Organization via UI
    await pageA.goto("/organizations/new");
    await pageA.getByLabel("ชื่อกลุ่มหรือองค์กร").fill(`บริษัททดสอบ ${suffix}`);
    await pageA.getByRole("button", { name: "สร้างกลุ่ม / องค์กร" }).click();
    await expect(pageA).toHaveURL(/\/organizations\/[^/]+\/overview$/);

    const orgId = pageA.url().split("/organizations/")[1]!.split("/")[0]!;
    expect(orgId.length).toBeGreaterThan(10);

    // 3. Create Department
    const deptRes = await ctxA.request.post(
      `/api/v1/organizations/${orgId}/departments`,
      {
        data: { name: "ฝ่ายการตลาด", code: "MKT" },
      }
    );
    expect(deptRes.status()).toBe(201);
    const deptJson = (await deptRes.json()) as {
      data: { department: { id: string } };
    };
    const departmentId = deptJson.data.department.id;

    // 4. Create Fund
    const fundRes = await ctxA.request.post("/api/v1/funds", {
      data: {
        organizationId: orgId,
        departmentId,
        code: "MKT-2026",
        name: "กองกลางฝ่ายการตลาด",
        type: "DEPARTMENT",
        mode: "SHARED_FUND",
        currency: "THB",
        initialAmount: "0.00",
        targetAmount: "25000.00",
      },
    });
    expect(fundRes.status()).toBe(201);
    const fundJson = (await fundRes.json()) as {
      data: { fund: { id: string; confirmedBalance: string; accounts: unknown[] } };
    };
    const fundId = fundJson.data.fund.id;
    expect(fundJson.data.fund.confirmedBalance).toBe("0.00");
    expect(fundJson.data.fund.accounts.length).toBe(4);

    // 5. Verify key Phase 1 UI pages render cleanly without horizontal overflow
    for (const route of [
      "/dashboard",
      "/groups",
      "/funds",
      "/profile",
      `/organizations/${orgId}/overview`,
      `/organizations/${orgId}/departments`,
      `/organizations/${orgId}/members`,
      `/funds/${fundId}/overview`,
      `/funds/${fundId}/members`,
      `/funds/${fundId}/settings`,
    ]) {
      await pageA.goto(route);
      const overflow = await pageA.evaluate(
        () =>
          document.documentElement.scrollWidth >
          document.documentElement.clientWidth
      );
      expect(overflow, `Horizontal overflow on ${route}`).toBe(false);
    }

    // 6. Create Invitation for User B as MEMBER
    const invRes = await ctxA.request.post(
      `/api/v1/organizations/${orgId}/invitations`,
      {
        data: { roleCode: "MEMBER" },
      }
    );
    expect(invRes.status()).toBe(201);
    const invJson = (await invRes.json()) as {
      data: { invitation: { inviteCode: string } };
    };
    const inviteCode = invJson.data.invitation.inviteCode;
    expect(inviteCode).toMatch(/^KK-/);

    // Context B: Invited Member
    const ctxB = await browser.newContext({
      baseURL,
      extraHTTPHeaders: { "x-forwarded-for": `198.51.101.${Math.floor(Math.random() * 200) + 1}` },
    });
    const regB = await ctxB.request.post("/api/v1/auth/register", {
      data: {
        email: userBEmail,
        password,
        displayName: "สมาชิก B",
      },
    });
    expect(regB.status()).toBe(201);

    // User B accepts invite code
    const acceptB = await ctxB.request.post(
      `/api/v1/invitations/${encodeURIComponent(inviteCode)}/accept`
    );
    expect(acceptB.status()).toBe(200);

    // User B CAN view the fund, but CANNOT edit the fund or create departments (MEMBER role)
    const viewFundB = await ctxB.request.get(`/api/v1/funds/${fundId}`);
    expect(viewFundB.status()).toBe(200);

    const editFundB = await ctxB.request.patch(`/api/v1/funds/${fundId}`, {
      data: { name: "พยายามแก้ชื่อโดยไม่มีสิทธิ์" },
    });
    expect(editFundB.status()).toBe(403);

    const createDeptB = await ctxB.request.post(
      `/api/v1/organizations/${orgId}/departments`,
      {
        data: { name: "แผนกเถื่อน", code: "BAD" },
      }
    );
    expect(createDeptB.status()).toBe(403);

    // Context C: Outsider from another tenant (Cross-Tenant IDOR verification)
    const ctxC = await browser.newContext({
      baseURL,
      extraHTTPHeaders: { "x-forwarded-for": `198.51.102.${Math.floor(Math.random() * 200) + 1}` },
    });
    const regC = await ctxC.request.post("/api/v1/auth/register", {
      data: {
        email: userCEmail,
        password,
        displayName: "ผู้ใช้นอกองค์กร C",
      },
    });
    expect(regC.status()).toBe(201);

    // Outsider C MUST be rejected (403) on every Org A / Fund A resource
    expect(
      (await ctxC.request.get(`/api/v1/organizations/${orgId}`)).status()
    ).toBe(403);
    expect(
      (await ctxC.request.patch(`/api/v1/organizations/${orgId}`, {
        data: { name: "IDOR Attack" },
      })).status()
    ).toBe(403);
    expect((await ctxC.request.get(`/api/v1/funds/${fundId}`)).status()).toBe(
      403
    );
    expect(
      (await ctxC.request.post("/api/v1/funds", {
        data: {
          organizationId: orgId,
          code: "IDOR-1",
          name: "Cross Tenant Fund",
        },
      })).status()
    ).toBe(403);

    // Invitation cannot be reused by User C
    expect(
      (
        await ctxC.request.post(
          `/api/v1/invitations/${encodeURIComponent(inviteCode)}/accept`
        )
      ).status()
    ).toBe(409);

    await ctxA.close();
    await ctxB.close();
    await ctxC.close();
  });

  test("registering from an invite link auto-joins the group without typing an invite code", async ({
    browser,
    baseURL,
  }) => {
    const suffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    const password = "KongKlang2026";
    const ownerEmail = `p1.linkowner.${suffix}@kongklang.test`;
    const joinerEmail = `p1.linkjoiner.${suffix}@kongklang.test`;

    // Owner creates an ACTIVITY_GROUP and generates an invite link
    const ownerCtx = await browser.newContext({
      baseURL,
      extraHTTPHeaders: {
        "x-forwarded-for": `198.51.103.${Math.floor(Math.random() * 200) + 1}`,
      },
    });
    expect(
      (
        await ownerCtx.request.post("/api/v1/auth/register", {
          data: { email: ownerEmail, password, displayName: "หัวหน้าทริป" },
        })
      ).status()
    ).toBe(201);

    const orgRes = await ownerCtx.request.post("/api/v1/organizations", {
      data: {
        name: `ทริปอัตโนมัติ ${suffix}`,
        type: "ACTIVITY_GROUP",
      },
    });
    expect(orgRes.status()).toBe(201);
    const orgJson = (await orgRes.json()) as {
      data: { organization: { id: string } };
    };
    const orgId = orgJson.data.organization.id;

    const invRes = await ownerCtx.request.post(
      `/api/v1/organizations/${orgId}/invitations`,
      { data: { roleCode: "MEMBER" } }
    );
    expect(invRes.status()).toBe(201);
    const invJson = (await invRes.json()) as {
      data: { inviteUrl: string };
    };
    const invitePath = new URL(invJson.data.inviteUrl).pathname;

    // Brand-new user opens the invite link, registers, and lands straight inside the group
    const joinerCtx = await browser.newContext({
      baseURL,
      extraHTTPHeaders: {
        "x-forwarded-for": `198.51.104.${Math.floor(Math.random() * 200) + 1}`,
      },
    });
    const joinerPage = await joinerCtx.newPage();

    await joinerPage.goto(invitePath);
    await expect(
      joinerPage.getByText(`ทริปอัตโนมัติ ${suffix}`).first()
    ).toBeVisible();
    await joinerPage
      .getByRole("link", { name: "สมัครสมาชิกและเข้าร่วม" })
      .click();

    await expect(joinerPage).toHaveURL(/\/register\?invite=/);
    await expect(
      joinerPage.getByText("ไม่ต้องกรอกรหัสเข้าร่วม").first()
    ).toBeVisible();

    await joinerPage.getByLabel("ชื่อที่แสดง").fill("เพื่อนร่วมทริป");
    await joinerPage.getByLabel("อีเมล").fill(joinerEmail);
    await joinerPage.getByLabel("รหัสผ่าน", { exact: true }).fill(password);
    await joinerPage.getByLabel("ยืนยันรหัสผ่าน").fill(password);
    await joinerPage
      .getByRole("button", { name: "สมัครสมาชิกและเข้าร่วมกลุ่ม" })
      .click();

    // Lands directly in the group page without ever typing an invite code
    await expect(joinerPage).toHaveURL(new RegExp(`/groups/${orgId}$`));
    await expect(
      joinerPage.getByRole("heading", { name: `ทริปอัตโนมัติ ${suffix}` })
    ).toBeVisible();

    // Also visible in /groups list
    await joinerPage.goto("/groups");
    await expect(
      joinerPage.getByText(`ทริปอัตโนมัติ ${suffix}`)
    ).toBeVisible();

    await ownerCtx.close();
    await joinerCtx.close();
  });
});
