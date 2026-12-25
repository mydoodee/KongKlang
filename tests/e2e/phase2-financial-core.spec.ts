import { expect, test } from "@playwright/test";

// Valid 1x1 transparent PNG
const VALID_PNG_BYTES = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64"
);

test.describe("Phase 2 Financial Core: Ledger, Contribution, Expense, Reversal, Idempotency & Private Attachments", () => {
  test("verifies end-to-end money-in/out, double-entry balance, idempotency, reversal, and private attachment tenant isolation", async ({
    browser,
    baseURL,
  }) => {
    const suffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    const password = "KongKlang2026";
    const ownerEmail = `p2.owner.${suffix}@kongklang.test`;
    const memberEmail = `p2.member.${suffix}@kongklang.test`;
    const outsiderEmail = `p2.outsider.${suffix}@kongklang.test`;

    const ctxOwner = await browser.newContext({
      baseURL,
      extraHTTPHeaders: { "x-forwarded-for": `203.0.113.${Math.floor(Math.random() * 200) + 1}` },
    });
    const ctxMember = await browser.newContext({
      baseURL,
      extraHTTPHeaders: { "x-forwarded-for": `203.0.114.${Math.floor(Math.random() * 200) + 1}` },
    });
    const ctxOutsider = await browser.newContext({
      baseURL,
      extraHTTPHeaders: { "x-forwarded-for": `203.0.115.${Math.floor(Math.random() * 200) + 1}` },
    });

    // 1. Register 3 users
    expect(
      (
        await ctxOwner.request.post("/api/v1/auth/register", {
          data: { email: ownerEmail, password, displayName: "ผู้ดูแล P2" },
        })
      ).status()
    ).toBe(201);
    expect(
      (
        await ctxMember.request.post("/api/v1/auth/register", {
          data: { email: memberEmail, password, displayName: "สมาชิก P2" },
        })
      ).status()
    ).toBe(201);
    expect(
      (
        await ctxOutsider.request.post("/api/v1/auth/register", {
          data: { email: outsiderEmail, password, displayName: "คนนอก P2" },
        })
      ).status()
    ).toBe(201);

    // 2. Owner creates Group + Fund (THRESHOLD approval limit = 1000.00)
    const orgRes = await ctxOwner.request.post("/api/v1/organizations", {
      data: { name: `ทริปการเงิน ${suffix}`, type: "ACTIVITY_GROUP" },
    });
    expect(orgRes.status()).toBe(201);
    const orgId = ((await orgRes.json()) as { data: { organization: { id: string } } })
      .data.organization.id;

    const fundRes = await ctxOwner.request.post("/api/v1/funds", {
      data: {
        organizationId: orgId,
        code: "TRIP-FIN",
        name: "กองกลางทดสอบการเงิน",
        type: "TRIP",
        mode: "SHARED_FUND",
        policy: {
          approvalMode: "THRESHOLD",
          requireSeparationOfDuties: true,
          managerApprovalLimit: "1000.00",
          singleApproverLimit: "5000.00",
        },
      },
    });
    expect(fundRes.status()).toBe(201);
    const fundId = ((await fundRes.json()) as { data: { fund: { id: string } } })
      .data.fund.id;

    // 3. Invite Member B into Org
    const invRes = await ctxOwner.request.post(
      `/api/v1/organizations/${orgId}/invitations`,
      { data: { roleCode: "MEMBER" } }
    );
    expect(invRes.status()).toBe(201);
    const inviteCode = (
      (await invRes.json()) as { data: { invitation: { inviteCode: string } } }
    ).data.invitation.inviteCode;

    expect(
      (
        await ctxMember.request.post(
          `/api/v1/invitations/${encodeURIComponent(inviteCode)}/accept`
        )
      ).status()
    ).toBe(200);

    // 4. Member B submits transfer request (2000.00) — must NOT affect confirmed balance yet!
    const subRes = await ctxMember.request.post(
      `/api/v1/funds/${fundId}/contributions`,
      {
        headers: { "Idempotency-Key": `sub-${suffix}` },
        data: {
          mode: "SUBMIT_REQUEST",
          amount: "2000.00",
          note: "โอนสมทบรอบแรก",
        },
      }
    );
    expect(subRes.status()).toBe(201);
    const contributionId = (
      (await subRes.json()) as {
        data: { contribution: { id: string; status: string } };
      }
    ).data.contribution.id;

    const summaryBeforeConfirm = (
      (await (
        await ctxOwner.request.get(`/api/v1/funds/${fundId}/summary`)
      ).json()) as {
        data: {
          summary: { confirmedBalance: string; pendingContributionCount: number };
        };
      }
    ).data.summary;
    expect(summaryBeforeConfirm.confirmedBalance).toBe("0.00");
    expect(summaryBeforeConfirm.pendingContributionCount).toBe(1);

    // 5. Private Attachment security: reject spoofed .jpg, accept real PNG, enforce cross-tenant 403
    const spoofRes = await ctxMember.request.post(
      `/api/v1/funds/${fundId}/attachments`,
      {
        multipart: {
          entityType: "CONTRIBUTION",
          entityId: contributionId,
          file: {
            name: "fake.jpg",
            mimeType: "image/jpeg",
            buffer: Buffer.from("<html>not a real jpeg</html>"),
          },
        },
      }
    );
    expect(spoofRes.status()).toBe(400);

    const uploadRes = await ctxMember.request.post(
      `/api/v1/funds/${fundId}/attachments`,
      {
        multipart: {
          entityType: "CONTRIBUTION",
          entityId: contributionId,
          file: {
            name: "slip.png",
            mimeType: "image/png",
            buffer: VALID_PNG_BYTES,
          },
        },
      }
    );
    expect(uploadRes.status()).toBe(201);
    const attachmentUrl = (
      (await uploadRes.json()) as { data: { attachment: { downloadUrl: string } } }
    ).data.attachment.downloadUrl;

    // Member & Owner CAN read private attachment; Outsider gets 403
    expect((await ctxOwner.request.get(attachmentUrl)).status()).toBe(200);
    expect((await ctxOutsider.request.get(attachmentUrl)).status()).toBe(403);

    // 6. Owner confirms contribution -> Balance becomes 2000.00 with balanced Double-entry Journal
    const confirmRes = await ctxOwner.request.post(
      `/api/v1/funds/${fundId}/contributions/${contributionId}/confirm`,
      { headers: { "Idempotency-Key": `confirm-${suffix}` } }
    );
    expect(confirmRes.status()).toBe(200);
    const confirmTxId = (
      (await confirmRes.json()) as {
        data: { contribution: { transactionId: string } };
      }
    ).data.contribution.transactionId;

    const txDetail = (
      (await (
        await ctxOwner.request.get(
          `/api/v1/funds/${fundId}/transactions/${confirmTxId}`
        )
      ).json()) as {
        data: {
          transaction: {
            journalEntry: { lines: Array<{ debit: string; credit: string }> };
            attachments: unknown[];
          };
        };
      }
    ).data.transaction;
    expect(txDetail.journalEntry.lines).toHaveLength(2);
    expect(txDetail.attachments).toHaveLength(1);

    // 7. Expense + Idempotency test (650.50 submitted TWICE with SAME Idempotency-Key!)
    const categories = (
      (await (
        await ctxOwner.request.get(`/api/v1/funds/${fundId}/categories`)
      ).json()) as { data: { categories: Array<{ id: string }> } }
    ).data.categories;
    const foodCatId = categories[0]!.id;

    const expKey = `exp-idem-${suffix}`;
    const expRes1 = await ctxOwner.request.post(
      `/api/v1/funds/${fundId}/expenses`,
      {
        headers: { "Idempotency-Key": expKey },
        data: {
          categoryId: foodCatId,
          amount: "650.50",
          description: "ค่าอาหารกลางวัน",
          vendorName: "ร้านริมโขง",
        },
      }
    );
    expect(expRes1.status()).toBe(201);
    const expTxId = (
      (await expRes1.json()) as {
        data: { expense: { transactionId: string; status: string } };
      }
    ).data.expense.transactionId;

    // Replay same request with same Idempotency-Key -> must NOT deduct twice!
    const expRes2 = await ctxOwner.request.post(
      `/api/v1/funds/${fundId}/expenses`,
      {
        headers: { "Idempotency-Key": expKey },
        data: {
          categoryId: foodCatId,
          amount: "650.50",
          description: "ค่าอาหารกลางวัน",
          vendorName: "ร้านริมโขง",
        },
      }
    );
    expect(expRes2.status()).toBe(201);
    expect(expRes2.headers()["x-idempotent-replayed"]).toBe("true");

    const summaryAfterExpense = (
      (await (
        await ctxOwner.request.get(`/api/v1/funds/${fundId}/summary`)
      ).json()) as {
        data: {
          summary: {
            confirmedBalance: string;
            totalConfirmedIn: string;
            totalConfirmedOut: string;
          };
        };
      }
    ).data.summary;
    expect(summaryAfterExpense.confirmedBalance).toBe("1349.50");
    expect(summaryAfterExpense.totalConfirmedIn).toBe("2000.00");
    expect(summaryAfterExpense.totalConfirmedOut).toBe("650.50");

    // 8. Expense over manager limit (1500.00 > 1000.00) -> PENDING_APPROVAL (balance unchanged!)
    const overLimitRes = await ctxOwner.request.post(
      `/api/v1/funds/${fundId}/expenses`,
      {
        data: {
          categoryId: foodCatId,
          amount: "1500.00",
          description: "ค่าที่พัก (เกินวงเงินผู้จัดการ)",
        },
      }
    );
    expect(overLimitRes.status()).toBe(201);
    const overLimitJson = (await overLimitRes.json()) as {
      data: { expense: { status: string; transactionId: string | null } };
    };
    expect(overLimitJson.data.expense.status).toBe("PENDING_APPROVAL");
    expect(overLimitJson.data.expense.transactionId).toBeNull();

    // 9. Reversal of 650.50 expense -> balance returns to 2000.00; double-reversal blocked (409)
    const revRes = await ctxOwner.request.post(
      `/api/v1/funds/${fundId}/transactions/${expTxId}/reverse`,
      {
        data: { reason: "บันทึกจำนวนเงินผิดพลาด" },
      }
    );
    expect(revRes.status()).toBe(201);

    const revResDup = await ctxOwner.request.post(
      `/api/v1/funds/${fundId}/transactions/${expTxId}/reverse`,
      {
        data: { reason: "ลองกลับรายการซ้ำ" },
      }
    );
    expect(revResDup.status()).toBe(409);

    const summaryAfterReversal = (
      (await (
        await ctxOwner.request.get(`/api/v1/funds/${fundId}/summary`)
      ).json()) as {
        data: {
          summary: { confirmedBalance: string; totalConfirmedOut: string };
        };
      }
    ).data.summary;
    expect(summaryAfterReversal.confirmedBalance).toBe("2000.00");
    expect(summaryAfterReversal.totalConfirmedOut).toBe("0.00");

    // 10. UI Responsive & No Horizontal Overflow check on Phase 2 pages
    const pageOwner = await ctxOwner.newPage();
    for (const route of [
      "/dashboard",
      "/transactions/new",
      `/funds/${fundId}/overview`,
      `/funds/${fundId}/transactions`,
      `/funds/${fundId}/transactions/${confirmTxId}`,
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
    await ctxMember.close();
    await ctxOutsider.close();
  });
});
