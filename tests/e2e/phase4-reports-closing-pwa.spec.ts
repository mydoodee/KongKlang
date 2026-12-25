import { expect, test } from "@playwright/test";

test.describe("Phase 4 Reports, Export, Audit Log RBAC, 7-Step Fund Closing & PWA", () => {
  test("full lifecycle: reports, CSV/XLSX export, audit RBAC, 7-step closing lock & PWA checks", async ({
    browser,
    baseURL,
  }) => {
    const suffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    const password = "KongKlang2026";
    const ownerEmail = `p4.owner.${suffix}@kongklang.test`;
    const memberEmail = `p4.member.${suffix}@kongklang.test`;
    const auditorEmail = `p4.auditor.${suffix}@kongklang.test`;
    const outsiderEmail = `p4.outsider.${suffix}@kongklang.test`;

    const ownerCtx = await browser.newContext({
      baseURL,
      extraHTTPHeaders: {
        "x-forwarded-for": `203.0.113.${Math.floor(Math.random() * 60) + 1}`,
      },
    });
    const memberCtx = await browser.newContext({
      baseURL,
      extraHTTPHeaders: {
        "x-forwarded-for": `203.0.113.${Math.floor(Math.random() * 60) + 65}`,
      },
    });
    const auditorCtx = await browser.newContext({
      baseURL,
      extraHTTPHeaders: {
        "x-forwarded-for": `203.0.113.${Math.floor(Math.random() * 60) + 130}`,
      },
    });
    const outsiderCtx = await browser.newContext({
      baseURL,
      extraHTTPHeaders: {
        "x-forwarded-for": `203.0.113.${Math.floor(Math.random() * 50) + 195}`,
      },
    });

    // 1. Register users
    const [rOwner, rMember, rAuditor, rOutsider] = await Promise.all([
      ownerCtx.request.post("/api/v1/auth/register", {
        data: { email: ownerEmail, password, displayName: "เจ้าของกองทุน P4" },
      }),
      memberCtx.request.post("/api/v1/auth/register", {
        data: { email: memberEmail, password, displayName: "สมาชิกทั่วไป P4" },
      }),
      auditorCtx.request.post("/api/v1/auth/register", {
        data: { email: auditorEmail, password, displayName: "ผู้ตรวจสอบ P4" },
      }),
      outsiderCtx.request.post("/api/v1/auth/register", {
        data: { email: outsiderEmail, password, displayName: "คนนอก P4" },
      }),
    ]);
    expect(rOwner.status()).toBe(201);
    expect(rMember.status()).toBe(201);
    expect(rAuditor.status()).toBe(201);
    expect(rOutsider.status()).toBe(201);

    const ownerUserId = (
      (await rOwner.json()) as { data: { user: { id: string } } }
    ).data.user.id;
    const memberUserId = (
      (await rMember.json()) as { data: { user: { id: string } } }
    ).data.user.id;

    // 2. Owner creates Organization & Invites Member + Auditor
    const orgRes = await ownerCtx.request.post("/api/v1/organizations", {
      data: { name: `องค์กรปิดงบ ${suffix}`, type: "ORGANIZATION" },
    });
    expect(orgRes.status()).toBe(201);
    const orgId = (
      (await orgRes.json()) as { data: { organization: { id: string } } }
    ).data.organization.id;

    const invMemberRes = await ownerCtx.request.post(
      `/api/v1/organizations/${orgId}/invitations`,
      { data: { roleCode: "MEMBER" } }
    );
    const memberInviteCode = (
      (await invMemberRes.json()) as {
        data: { invitation: { inviteCode: string } };
      }
    ).data.invitation.inviteCode;
    expect(
      (
        await memberCtx.request.post(
          `/api/v1/invitations/${encodeURIComponent(memberInviteCode)}/accept`
        )
      ).status()
    ).toBe(200);

    const invAuditorRes = await ownerCtx.request.post(
      `/api/v1/organizations/${orgId}/invitations`,
      { data: { roleCode: "AUDITOR" } }
    );
    const auditorInviteCode = (
      (await invAuditorRes.json()) as {
        data: { invitation: { inviteCode: string } };
      }
    ).data.invitation.inviteCode;
    expect(
      (
        await auditorCtx.request.post(
          `/api/v1/invitations/${encodeURIComponent(auditorInviteCode)}/accept`
        )
      ).status()
    ).toBe(200);

    // 3. Create HYBRID Fund (THRESHOLD: managerLimit 1500, singleApproverLimit 5000, SoD off for single-owner test or reject by approver)
    const fundRes = await ownerCtx.request.post("/api/v1/funds", {
      data: {
        organizationId: orgId,
        code: "CLOSE-26",
        name: "กองทุนทดสอบปิดงบ",
        type: "TRIP",
        mode: "HYBRID",
        currency: "THB",
        initialAmount: "0.00",
        policy: {
          approvalMode: "THRESHOLD",
          requireSeparationOfDuties: false,
          managerApprovalLimit: "1500.00",
          singleApproverLimit: "5000.00",
        },
      },
    });
    expect(fundRes.status()).toBe(201);
    const fundId = (
      (await fundRes.json()) as { data: { fund: { id: string } } }
    ).data.fund.id;

    // Add member to fund
    expect(
      (
        await ownerCtx.request.post(`/api/v1/funds/${fundId}/members`, {
          data: { userId: memberUserId, roleCode: "MEMBER" },
        })
      ).status()
    ).toBe(201);

    // 4. Money In (5000.00) + Posted Expense (1200.00) + Out-of-Pocket Shared Expense (600.00) + Pending Approval Expense (2500.00)
    expect(
      (
        await ownerCtx.request.post(`/api/v1/funds/${fundId}/contributions`, {
          headers: { "Idempotency-Key": `p4-contrib-${suffix}` },
          data: {
            contributorUserId: ownerUserId,
            type: "MEMBER_CONTRIBUTION",
            amount: "5000.00",
            paymentMethod: "BANK_TRANSFER",
            note: "สมทบทริป",
            mode: "DIRECT_CONFIRM",
          },
        })
      ).status()
    ).toBe(201);

    const catRes = await ownerCtx.request.get(
      `/api/v1/funds/${fundId}/categories`
    );
    const catId = (
      (await catRes.json()) as {
        data: { categories: Array<{ id: string }> };
      }
    ).data.categories[0]!.id;

    expect(
      (
        await ownerCtx.request.post(`/api/v1/funds/${fundId}/expenses`, {
          headers: { "Idempotency-Key": `p4-exp1-${suffix}` },
          data: {
            categoryId: catId,
            amount: "1200.00",
            description: "ค่าอาหารกองกลาง",
            paidByUserId: ownerUserId,
            paymentMethod: "CASH",
            fundingSource: "FUND_MONEY",
          },
        })
      ).status()
    ).toBe(201);

    expect(
      (
        await ownerCtx.request.post(`/api/v1/funds/${fundId}/expenses`, {
          headers: { "Idempotency-Key": `p4-exp2-${suffix}` },
          data: {
            categoryId: catId,
            amount: "600.00",
            description: "ค่ากาแฟหารกัน",
            paidByUserId: ownerUserId,
            paymentMethod: "CASH",
            fundingSource: "OUT_OF_POCKET",
            splitMethod: "EQUAL",
            shares: [{ userId: ownerUserId }, { userId: memberUserId }],
          },
        })
      ).status()
    ).toBe(201);

    // Pending approval expense (2500.00 > 1500.00)
    const pendingExpRes = await ownerCtx.request.post(
      `/api/v1/funds/${fundId}/expenses`,
      {
        headers: { "Idempotency-Key": `p4-exp3-${suffix}` },
        data: {
          categoryId: catId,
          amount: "2500.00",
          description: "ค่าจองรถตู้รออนุมัติ",
          paidByUserId: ownerUserId,
          paymentMethod: "BANK_TRANSFER",
          fundingSource: "FUND_MONEY",
        },
      }
    );
    expect(pendingExpRes.status()).toBe(201);
    const pendingExpenseId = (
      (await pendingExpRes.json()) as {
        data: { expense: { id: string; status: string } };
      }
    ).data.expense.id;

    // 5. Reports API & Exports (CSV + XLSX)
    const repRes = await ownerCtx.request.get(
      `/api/v1/funds/${fundId}/reports`
    );
    expect(repRes.status()).toBe(200);
    const repJson = (await repRes.json()) as {
      data: {
        report: {
          summary: {
            confirmedBalance: string;
            totalConfirmedIn: string;
            totalConfirmedOut: string;
            pendingExpenseCount: number;
          };
          settlements: { totalUnsettledAmount: string };
        };
      };
    };
    expect(repJson.data.report.summary.confirmedBalance).toBe("3800.00");
    expect(repJson.data.report.summary.totalConfirmedIn).toBe("5000.00");
    expect(repJson.data.report.summary.totalConfirmedOut).toBe("1200.00");
    expect(repJson.data.report.summary.pendingExpenseCount).toBe(1);
    expect(repJson.data.report.settlements.totalUnsettledAmount).toBe("300.00");

    const csvRes = await ownerCtx.request.get(
      `/api/v1/funds/${fundId}/reports/export?format=csv`
    );
    expect(csvRes.status()).toBe(200);
    expect(csvRes.headers()["content-type"]).toContain("text/csv");
    const csvBody = await csvRes.body();
    expect(csvBody[0]).toBe(0xef);
    expect(csvBody[1]).toBe(0xbb);
    expect(csvBody[2]).toBe(0xbf);

    const xlsxRes = await ownerCtx.request.get(
      `/api/v1/funds/${fundId}/reports/export?format=xlsx`
    );
    expect(xlsxRes.status()).toBe(200);
    expect(xlsxRes.headers()["content-type"]).toContain(
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    const xlsxBody = await xlsxRes.body();
    expect(xlsxBody[0]).toBe(0x50); // 'P'
    expect(xlsxBody[1]).toBe(0x4b); // 'K'

    // 6. Audit Log RBAC & Cross-Tenant Isolation
    expect(
      (await ownerCtx.request.get(`/api/v1/funds/${fundId}/audit-logs`)).status()
    ).toBe(200);
    expect(
      (
        await auditorCtx.request.get(`/api/v1/funds/${fundId}/audit-logs`)
      ).status()
    ).toBe(200);
    expect(
      (
        await auditorCtx.request.get(
          `/api/v1/organizations/${orgId}/audit-logs`
        )
      ).status()
    ).toBe(200);
    // Regular MEMBER must NOT read Audit Logs
    expect(
      (
        await memberCtx.request.get(`/api/v1/funds/${fundId}/audit-logs`)
      ).status()
    ).toBe(403);
    expect(
      (
        await memberCtx.request.get(`/api/v1/organizations/${orgId}/audit-logs`)
      ).status()
    ).toBe(403);
    // Outsider blocked across all Phase 4 endpoints
    expect(
      (await outsiderCtx.request.get(`/api/v1/funds/${fundId}/reports`)).status()
    ).toBe(403);
    expect(
      (
        await outsiderCtx.request.get(
          `/api/v1/funds/${fundId}/reports/export?format=csv`
        )
      ).status()
    ).toBe(403);
    expect(
      (await outsiderCtx.request.get(`/api/v1/funds/${fundId}/closing`)).status()
    ).toBe(403);
    expect(
      (
        await outsiderCtx.request.get(`/api/v1/funds/${fundId}/audit-logs`)
      ).status()
    ).toBe(403);

    // 7. Fund Closing blocked while pending approval exists
    const blockedCloseRes = await ownerCtx.request.post(
      `/api/v1/funds/${fundId}/closing`,
      {
        headers: { "Idempotency-Key": `p4-close-blocked-${suffix}` },
        data: {
          actualCashBalance: "3800.00",
          reconciliationNote: "ทดลองปิดตอนมีรายการค้าง",
          acknowledgeUnsettled: true,
        },
      }
    );
    expect(blockedCloseRes.status()).toBe(409);

    // Reject pending expense so blockers become 0
    expect(
      (
        await ownerCtx.request.post(
          `/api/v1/funds/${fundId}/approvals/${pendingExpenseId}/decide`,
          {
            headers: { "Idempotency-Key": `p4-reject-pending-${suffix}` },
            data: { decision: "REJECTED", comment: "ยกเลิกก่อนปิดทริป" },
          }
        )
      ).status()
    ).toBe(200);

    // 8. Close Fund via UI (verify Reports, Print, Audit UI & Zero Overflow)
    const ownerPage = await ownerCtx.newPage();
    for (const route of [
      `/funds/${fundId}/reports`,
      `/funds/${fundId}/reports/print`,
      `/funds/${fundId}/audit`,
      `/organizations/${orgId}/audit`,
      `/offline`,
    ]) {
      await ownerPage.goto(route);
      const overflow = await ownerPage.evaluate(
        () =>
          document.documentElement.scrollWidth >
          document.documentElement.clientWidth
      );
      expect(overflow, `Horizontal overflow on ${route}`).toBe(false);
    }

    // Perform closing on /funds/[fundId]/reports UI
    await ownerPage.goto(`/funds/${fundId}/reports`);
    await ownerPage
      .getByLabel(/หมายเหตุกระทบยอด/)
      .fill("นับเงินสดจริงครบ 3,800 บาท และรับทราบยอดค้างระหว่างสมาชิก");
    await ownerPage.getByRole("checkbox").check();
    await ownerPage
      .getByRole("button", { name: "ยืนยันกระทบยอดและปิดกองทุน (Closed)" })
      .click();

    await expect(
      ownerPage.getByText("บันทึกการปิดกองทุนเรียบร้อยแล้ว")
    ).toBeVisible();

    // 9. Verify CLOSED fund blocks new financial mutations
    expect(
      (
        await ownerCtx.request.post(`/api/v1/funds/${fundId}/contributions`, {
          headers: { "Idempotency-Key": `p4-after-close-c-${suffix}` },
          data: {
            contributorUserId: ownerUserId,
            type: "MEMBER_CONTRIBUTION",
            amount: "100.00",
            paymentMethod: "CASH",
            mode: "DIRECT_CONFIRM",
          },
        })
      ).status()
    ).toBe(400);

    expect(
      (
        await ownerCtx.request.post(`/api/v1/funds/${fundId}/settlements`, {
          data: {
            toUserId: ownerUserId,
            fromUserId: memberUserId,
            amount: "100.00",
            paymentMethod: "CASH",
          },
        })
      ).status()
    ).toBe(409);

    // Verify FUND_CLOSED recorded in Audit Log
    const auditAfter = await ownerCtx.request.get(
      `/api/v1/funds/${fundId}/audit-logs?action=FUND_CLOSED`
    );
    expect(auditAfter.status()).toBe(200);
    const auditAfterJson = (await auditAfter.json()) as {
      data: { items: Array<{ action: string }> };
    };
    expect(auditAfterJson.data.items.length).toBeGreaterThanOrEqual(1);

    // 10. Verify PWA Manifest, Icons, Service Worker & Offline Banner
    const manifestRes = await ownerCtx.request.get("/manifest.webmanifest");
    expect(manifestRes.status()).toBe(200);
    const manifestJson = (await manifestRes.json()) as {
      name: string;
      display: string;
      theme_color: string;
      icons: Array<{ src: string }>;
    };
    expect(manifestJson.name).toBe("KongKlang (กองกลาง)");
    expect(manifestJson.display).toBe("standalone");
    expect(manifestJson.theme_color).toBe("#D96C91");
    expect(manifestJson.icons.length).toBeGreaterThanOrEqual(3);

    for (const icon of manifestJson.icons) {
      const iconRes = await ownerCtx.request.get(icon.src);
      expect(iconRes.status()).toBe(200);
      expect(iconRes.headers()["content-type"]).toContain("image/png");
    }

    const swRes = await ownerCtx.request.get("/sw.js");
    expect(swRes.status()).toBe(200);
    expect(swRes.headers()["cache-control"]).toContain("no-cache");

    // Simulate going offline and verify the honest Offline Banner renders
    await ownerPage.goto("/dashboard");
    await ownerCtx.setOffline(true);
    await ownerPage.evaluate(() => window.dispatchEvent(new Event("offline")));
    await expect(
      ownerPage.getByText(/คุณกำลังออฟไลน์/)
    ).toBeVisible();
    await ownerCtx.setOffline(false);

    await ownerCtx.close();
    await memberCtx.close();
    await auditorCtx.close();
    await outsiderCtx.close();
  });
});
