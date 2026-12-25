import { expect, test } from "@playwright/test";

test.describe("Phase 3 Shared Expense, Multi-Step Approval & Notifications", () => {
  test("verifies 2-step approval with Separation of Duties, low-balance alert, out-of-pocket split & settlement", async ({
    browser,
    baseURL,
  }) => {
    const suffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    const password = "KongKlang2026";
    const ipBase = Math.floor(Math.random() * 150) + 10;

    const ctxOwner = await browser.newContext({
      baseURL,
      extraHTTPHeaders: { "x-forwarded-for": `198.18.1.${ipBase}` },
    });
    const ctxApprover1 = await browser.newContext({
      baseURL,
      extraHTTPHeaders: { "x-forwarded-for": `198.18.2.${ipBase}` },
    });
    const ctxApprover2 = await browser.newContext({
      baseURL,
      extraHTTPHeaders: { "x-forwarded-for": `198.18.3.${ipBase}` },
    });
    const ctxMember = await browser.newContext({
      baseURL,
      extraHTTPHeaders: { "x-forwarded-for": `198.18.4.${ipBase}` },
    });

    async function registerUser(
      ctx: typeof ctxOwner,
      email: string,
      displayName: string
    ): Promise<string> {
      const res = await ctx.request.post("/api/v1/auth/register", {
        data: { email, password, displayName },
      });
      expect(res.status()).toBe(201);
      return ((await res.json()) as { data: { user: { id: string } } }).data
        .user.id;
    }

    const ownerId = await registerUser(
      ctxOwner,
      `p3.owner.${suffix}@kongklang.test`,
      "ผู้ดูแล P3"
    );
    const approver1Id = await registerUser(
      ctxApprover1,
      `p3.app1.${suffix}@kongklang.test`,
      "ผู้อนุมัติ 1"
    );
    const approver2Id = await registerUser(
      ctxApprover2,
      `p3.app2.${suffix}@kongklang.test`,
      "ผู้อนุมัติ 2"
    );
    const memberId = await registerUser(
      ctxMember,
      `p3.mem.${suffix}@kongklang.test`,
      "สมาชิก B"
    );

    // 1. Owner creates Organization + HYBRID Fund with lowBalanceAlert = 5000.00
    const orgRes = await ctxOwner.request.post("/api/v1/organizations", {
      data: { name: `องค์กรทดสอบ P3 ${suffix}`, type: "ORGANIZATION" },
    });
    expect(orgRes.status()).toBe(201);
    const orgId = (
      (await orgRes.json()) as { data: { organization: { id: string } } }
    ).data.organization.id;

    const fundRes = await ctxOwner.request.post("/api/v1/funds", {
      data: {
        organizationId: orgId,
        code: "P3-HYBRID",
        name: "กองกลางผสม P3",
        type: "PROJECT",
        mode: "HYBRID",
        policy: {
          approvalMode: "THRESHOLD",
          requireSeparationOfDuties: true,
          managerApprovalLimit: "1000.00",
          singleApproverLimit: "5000.00",
          lowBalanceAlertAmount: "5000.00",
        },
      },
    });
    expect(fundRes.status()).toBe(201);
    const fundId = ((await fundRes.json()) as { data: { fund: { id: string } } })
      .data.fund.id;

    // 2. Invite & add Approver 1, Approver 2, and Member B
    async function joinAndAssign(
      ctx: typeof ctxOwner,
      userId: string,
      fundRole: "APPROVER" | "MEMBER"
    ) {
      const invRes = await ctxOwner.request.post(
        `/api/v1/organizations/${orgId}/invitations`,
        { data: { roleCode: "MEMBER" } }
      );
      expect(invRes.status()).toBe(201);
      const code = (
        (await invRes.json()) as { data: { invitation: { inviteCode: string } } }
      ).data.invitation.inviteCode;

      expect(
        (
          await ctx.request.post(
            `/api/v1/invitations/${encodeURIComponent(code)}/accept`
          )
        ).status()
      ).toBe(200);

      expect(
        (
          await ctxOwner.request.post(`/api/v1/funds/${fundId}/members`, {
            data: { userId, roleCode: fundRole },
          })
        ).status()
      ).toBe(201);
    }

    await joinAndAssign(ctxApprover1, approver1Id, "APPROVER");
    await joinAndAssign(ctxApprover2, approver2Id, "APPROVER");
    await joinAndAssign(ctxMember, memberId, "MEMBER");

    // 3. Owner puts 10,000.00 into the fund
    expect(
      (
        await ctxOwner.request.post(`/api/v1/funds/${fundId}/contributions`, {
          data: {
            mode: "DIRECT_CONFIRM",
            amount: "10000.00",
            note: "งบโครงการตั้งต้น",
          },
        })
      ).status()
    ).toBe(201);

    const categories = (
      (await (
        await ctxOwner.request.get(`/api/v1/funds/${fundId}/categories`)
      ).json()) as { data: { categories: Array<{ id: string }> } }
    ).data.categories;
    const catId = categories[0]!.id;

    // 4. Owner submits 6,000.00 FUND_MONEY expense (> 5,000 -> requires 2 approvers!)
    const bigExpRes = await ctxOwner.request.post(
      `/api/v1/funds/${fundId}/expenses`,
      {
        data: {
          categoryId: catId,
          amount: "6000.00",
          description: "จัดซื้ออุปกรณ์โครงการ",
          fundingSource: "FUND_MONEY",
          splitMethod: "NONE",
        },
      }
    );
    expect(bigExpRes.status()).toBe(201);
    const bigExp = (
      (await bigExpRes.json()) as {
        data: {
          expense: { id: string; status: string; requiredApprovals: number };
        };
      }
    ).data.expense;
    expect(bigExp.status).toBe("PENDING_APPROVAL");
    expect(bigExp.requiredApprovals).toBe(2);

    // Separation of Duties: Owner (recorder) CANNOT approve their own expense (403)
    expect(
      (
        await ctxOwner.request.post(
          `/api/v1/funds/${fundId}/approvals/${bigExp.id}/decide`,
          { data: { decision: "APPROVED" } }
        )
      ).status()
    ).toBe(403);

    // Regular MEMBER CANNOT approve (403)
    expect(
      (
        await ctxMember.request.post(
          `/api/v1/funds/${fundId}/approvals/${bigExp.id}/decide`,
          { data: { decision: "APPROVED" } }
        )
      ).status()
    ).toBe(403);

    // Step 1/2: Approver 1 approves -> still PENDING_APPROVAL, balance still 10,000.00
    const step1Res = await ctxApprover1.request.post(
      `/api/v1/funds/${fundId}/approvals/${bigExp.id}/decide`,
      { data: { decision: "APPROVED", comment: "ตรวจสอบใบเสนอราคาแล้ว" } }
    );
    expect(step1Res.status()).toBe(200);
    expect(
      ((await step1Res.json()) as { data: { approval: { expenseStatus: string } } })
        .data.approval.expenseStatus
    ).toBe("PENDING_APPROVAL");

    // Duplicate approval by Approver 1 blocked (409)
    expect(
      (
        await ctxApprover1.request.post(
          `/api/v1/funds/${fundId}/approvals/${bigExp.id}/decide`,
          { data: { decision: "APPROVED" } }
        )
      ).status()
    ).toBe(409);

    // Step 2/2: Approver 2 approves -> POSTED & Ledger deducted to 4,000.00 (< 5,000 low alert!)
    const step2Res = await ctxApprover2.request.post(
      `/api/v1/funds/${fundId}/approvals/${bigExp.id}/decide`,
      { data: { decision: "APPROVED", comment: "อนุมัติขั้นที่ 2" } }
    );
    expect(step2Res.status()).toBe(200);
    expect(
      ((await step2Res.json()) as { data: { approval: { expenseStatus: string } } })
        .data.approval.expenseStatus
    ).toBe("POSTED");

    const sumAfterApproval = (
      (await (
        await ctxOwner.request.get(`/api/v1/funds/${fundId}/summary`)
      ).json()) as { data: { summary: { confirmedBalance: string } } }
    ).data.summary;
    expect(sumAfterApproval.confirmedBalance).toBe("4000.00");

    // 5. Shared Expense (OUT_OF_POCKET): Member B pays 300.00 split equally among 3 people
    const splitExpRes = await ctxMember.request.post(
      `/api/v1/funds/${fundId}/expenses`,
      {
        data: {
          categoryId: catId,
          amount: "300.00",
          description: "ค่าอาหารหาร 3 คน",
          fundingSource: "OUT_OF_POCKET",
          paidByUserId: memberId,
          splitMethod: "EQUAL",
          shares: [
            { userId: ownerId },
            { userId: memberId },
            { userId: approver1Id },
          ],
        },
      }
    );
    expect(splitExpRes.status()).toBe(201);
    expect(
      ((await splitExpRes.json()) as { data: { expense: { status: string } } })
        .data.expense.status
    ).toBe("APPROVED");

    // Fund balance MUST remain 4,000.00 (out-of-pocket shared expense is separated from fund cash!)
    const sumAfterSplit = (
      (await (
        await ctxOwner.request.get(`/api/v1/funds/${fundId}/summary`)
      ).json()) as { data: { summary: { confirmedBalance: string } } }
    ).data.summary;
    expect(sumAfterSplit.confirmedBalance).toBe("4000.00");

    // 6. Owner settles 100.00 to Member B -> Member B confirms -> Owner's net balance becomes 0.00
    const settleRes = await ctxOwner.request.post(
      `/api/v1/funds/${fundId}/settlements`,
      {
        data: {
          toUserId: memberId,
          amount: "100.00",
          note: "โอนคืนค่าอาหารแล้ว",
        },
      }
    );
    expect(settleRes.status()).toBe(201);
    const settlementId = (
      (await settleRes.json()) as { data: { settlement: { id: string } } }
    ).data.settlement.id;

    expect(
      (
        await ctxMember.request.post(
          `/api/v1/funds/${fundId}/settlements/${settlementId}/confirm`
        )
      ).status()
    ).toBe(200);

    const board = (
      (await (
        await ctxOwner.request.get(`/api/v1/funds/${fundId}/settlements`)
      ).json()) as {
        data: {
          memberBalances: Array<{ userId: string; netBalance: string }>;
          suggestedTransfers: Array<{
            fromUserId: string;
            toUserId: string;
            amount: string;
          }>;
        };
      }
    ).data;

    const ownerNet = board.memberBalances.find(
      (m) => m.userId === ownerId
    )?.netBalance;
    const memberNet = board.memberBalances.find(
      (m) => m.userId === memberId
    )?.netBalance;
    expect(ownerNet).toBe("0.00");
    expect(memberNet).toBe("100.00");
    expect(board.suggestedTransfers).toEqual([
      {
        fromUserId: approver1Id,
        fromName: "ผู้อนุมัติ 1",
        toUserId: memberId,
        toName: "สมาชิก B",
        amount: "100.00",
        currency: "THB",
      },
    ]);

    // Fund balance MUST STILL be 4,000.00 (settlement is NOT fund revenue!)
    const sumAfterSettle = (
      (await (
        await ctxOwner.request.get(`/api/v1/funds/${fundId}/summary`)
      ).json()) as { data: { summary: { confirmedBalance: string } } }
    ).data.summary;
    expect(sumAfterSettle.confirmedBalance).toBe("4000.00");

    // 7. Notifications Center check (Owner should have approval + low balance + settlement alerts)
    const notifJson = (
      (await (await ctxOwner.request.get("/api/v1/notifications")).json()) as {
        data: { notifications: Array<{ type: string }>; unreadCount: number };
      }
    ).data;
    expect(notifJson.unreadCount).toBeGreaterThanOrEqual(2);
    expect(notifJson.notifications.some((n) => n.type === "LOW_BALANCE_ALERT")).toBe(
      true
    );

    expect(
      (await ctxOwner.request.post("/api/v1/notifications/read-all")).status()
    ).toBe(200);

    // 8. Responsive Zero Horizontal Overflow on Phase 3 pages
    const pageOwner = await ctxOwner.newPage();
    for (const route of [
      "/dashboard",
      "/notifications",
      `/funds/${fundId}/approvals`,
      `/funds/${fundId}/settlements`,
    ]) {
      await pageOwner.goto(route);
      const overflow = await pageOwner.evaluate(
        () =>
          document.documentElement.scrollWidth >
          document.documentElement.clientWidth
      );
      expect(overflow, `Horizontal overflow on ${route}`).toBe(false);
    }

    await ctxOwner.close();
    await ctxApprover1.close();
    await ctxApprover2.close();
    await ctxMember.close();
  });
});
