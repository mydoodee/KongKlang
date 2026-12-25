import { expect, test } from "@playwright/test";

// Minimal 1x1 PNG bytes for testing slip upload + parser endpoint
const MINI_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2dIAAAAASUVORK5CYII=",
  "base64"
);

test.describe("Simplified Group-First Flow & Slip Scanner", () => {
  test("1-step group creation with initial fund & budget -> separate Money-In & Money-Out tabs with slip parse -> summary -> close group", async ({
    browser,
    baseURL,
  }) => {
    const suffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    const email = `flow.creator.${suffix}@kongklang.test`;
    const password = "KongKlang2026";
    const groupName = `ทริปเลย ${suffix}`;

    const ctx = await browser.newContext({
      baseURL,
      extraHTTPHeaders: {
        "x-forwarded-for": `198.51.105.${Math.floor(Math.random() * 200) + 1}`,
      },
    });
    const page = await ctx.newPage();

    expect(
      (
        await ctx.request.post("/api/v1/auth/register", {
          data: { email, password, displayName: "ผู้สร้างทริป" },
        })
      ).status()
    ).toBe(201);

    // 1. Single-step Create Group with Initial Fund + Budget + Start/End dates
    await page.goto("/groups/new");
    await page.getByLabel("ชื่อกลุ่ม / ชื่อทริป").fill(groupName);
    await page.getByLabel(/เงินกองกลางตั้งต้น/).fill("3000");
    await page.getByLabel(/เป้าหมาย \/ งบประมาณ/).fill("10000");
    await page.getByLabel(/วันที่เริ่มต้น/).fill("2026-12-26");
    await page.getByLabel(/วันที่สิ้นสุด/).fill("2026-12-28");
    await page.getByLabel("ธนาคาร / พร้อมเพย์").fill("พร้อมเพย์ (กสิกรไทย)");
    await page.getByLabel("เบอร์พร้อมเพย์ / เลขที่บัญชี").fill("081-234-5678");
    await page.getByLabel("ชื่อบัญชี (เจ้าของบัญชีกลาง)").fill("นายปีเตอร์ ใจดี");
    await page.getByLabel(/ยอดสมทบต่อคน/).fill("2500");
    await page
      .getByRole("button", { name: "สร้างกลุ่มและเริ่มใช้งาน" })
      .click();

    await expect(page).toHaveURL(/\/funds\/[^/]+\/overview$/);
    const fundId = page.url().split("/funds/")[1]!.split("/")[0]!;

    // Verify initial fund balance (3,000.00), PromptPay QR Code (2,500.00), and รับ/จ่าย tabs appear on Overview
    await expect(page.getByText("฿3,000.00").first()).toBeVisible();
    await expect(page.getByText("081-234-5678").first()).toBeVisible();
    await expect(page.getByText("นายปีเตอร์ ใจดี").first()).toBeVisible();
    await expect(
      page.getByAltText("QR Code พร้อมเพย์สำหรับโอนเงินเข้ากองกลาง")
    ).toBeVisible();
    await expect(page.getByText("฿2,500.00").first()).toBeVisible();
    await expect(page.getByText(/2026-12-26/).first()).toBeVisible();
    await expect(page.getByRole("link", { name: "รับ", exact: true }).first()).toBeVisible();
    await expect(page.getByRole("link", { name: "จ่าย", exact: true }).first()).toBeVisible();
    await expect(page.getByRole("link", { name: "สรุปยอด", exact: true }).first()).toBeVisible();

    // 2. Test Slip Parse API with Thai Bank Slip Mini-QR payload (KBank 004)
    const kbankSub = "00060000010103004021420261225998877";
    const kbankQr = `00${String(kbankSub.length).padStart(2, "0")}${kbankSub}5102TH9104ABCD`;
    const parseRes = await ctx.request.post(
      `/api/v1/funds/${fundId}/slips/parse`,
      {
        multipart: {
          mode: "INCOME",
          qrPayload: kbankQr,
          file: {
            name: "slip-kbank.png",
            mimeType: "image/png",
            buffer: MINI_PNG,
          },
        },
      }
    );
    expect(parseRes.status()).toBe(200);
    const parseJson = (await parseRes.json()) as {
      data: {
        parsed: {
          qrVerified: boolean;
          bankName: string;
          referenceNo: string;
        };
      };
    };
    expect(parseJson.data.parsed.qrVerified).toBe(true);
    expect(parseJson.data.parsed.bankName).toContain("กสิกรไทย");
    expect(parseJson.data.parsed.referenceNo).toBe("20261225998877");

    // 3. Separate Money-In Tab (/income) — PromptPay QR + open-amount toggle + member tracker + record 1000.00
    await page.goto(`/funds/${fundId}/income`);
    await expect(page.getByText("081-234-5678").first()).toBeVisible();
    await expect(
      page.getByAltText("QR Code พร้อมเพย์สำหรับโอนเงินเข้ากองกลาง")
    ).toBeVisible();
    await expect(page.getByText(/สถานะการโอนสมทบของสมาชิก/)).toBeVisible();
    await page.getByRole("button", { name: "ไม่ระบุยอด (แบบเดิม)" }).click();
    await expect(page.getByText("กรอกจำนวนเงินในแอปธนาคาร")).toBeVisible();
    const incomeOverflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth
    );
    expect(incomeOverflow).toBe(false);

    await page.getByLabel("จำนวนเงิน (บาท)").fill("1000");
    await page
      .getByRole("button", { name: "บันทึกรับเข้ากองกลาง" })
      .click();
    await expect(page.getByText(/บันทึกและยืนยันเงินเข้าเรียบร้อย/)).toBeVisible();

    // 4. Separate Money-Out Tab (/expenses) — zero overflow + immediate post (no approval friction!)
    await page.goto(`/funds/${fundId}/expenses`);
    const expOverflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth
    );
    expect(expOverflow).toBe(false);

    await page.getByLabel("จำนวนเงินรวม (บาท)").fill("500");
    await page.getByLabel("รายละเอียดรายจ่าย").fill("ค่ากาแฟและขนม");
    await page.getByRole("button", { name: "บันทึกจ่าย", exact: true }).click();
    await expect(
      page.getByText(/บันทึกรายจ่ายและลงสมุดบัญชีเรียบร้อย/)
    ).toBeVisible();

    // 4b. Invite a regular MEMBER and verify MEMBER can pay from FUND_MONEY (deducts balance immediately) + Realtime pulse updates!
    const pulseBeforeRes = await ctx.request.get(
      `/api/v1/realtime/pulse?fundId=${fundId}`
    );
    expect(pulseBeforeRes.status()).toBe(200);
    const versionBefore = (
      (await pulseBeforeRes.json()) as { data: { version: string } }
    ).data.version;

    const fundDetailRes = await ctx.request.get(`/api/v1/funds/${fundId}`);
    const orgId = (
      (await fundDetailRes.json()) as {
        data: { fund: { organizationId: string } };
      }
    ).data.fund.organizationId;

    const invRes = await ctx.request.post(
      `/api/v1/organizations/${orgId}/invitations`,
      { data: { roleCode: "MEMBER" } }
    );
    const invCode = (
      (await invRes.json()) as {
        data: { invitation: { inviteCode: string } };
      }
    ).data.invitation.inviteCode;

    const memberCtx = await browser.newContext({
      baseURL,
      extraHTTPHeaders: {
        "x-forwarded-for": `198.51.106.${Math.floor(Math.random() * 200) + 1}`,
      },
    });
    expect(
      (
        await memberCtx.request.post("/api/v1/auth/register", {
          data: {
            email: `flow.member.${suffix}@kongklang.test`,
            password,
            displayName: "สมาชิกทริป",
            inviteToken: invCode,
          },
        })
      ).status()
    ).toBe(201);

    const memberPage = await memberCtx.newPage();
    await memberPage.goto(`/funds/${fundId}/expenses`);
    // Regular MEMBER in open group MUST default to FUND_MONEY (cuts balance immediately!)
    await memberPage.getByLabel("จำนวนเงินรวม (บาท)").fill("400");
    await memberPage.getByLabel("รายละเอียดรายจ่าย").fill("ค่าน้ำมันรถสมาชิกจ่าย");
    await memberPage
      .getByRole("button", { name: "บันทึกจ่าย", exact: true })
      .click();
    await expect(
      memberPage.getByText(/บันทึกรายจ่ายและลงสมุดบัญชีเรียบร้อย/)
    ).toBeVisible();

    // Regular MEMBER must NOT be able to delete the group (403)
    expect(
      (
        await memberCtx.request.delete(`/api/v1/organizations/${orgId}`)
      ).status()
    ).toBe(403);

    // Realtime pulse version MUST change so owner's screen auto-refreshes!
    const pulseAfterRes = await ctx.request.get(
      `/api/v1/realtime/pulse?fundId=${fundId}`
    );
    expect(pulseAfterRes.status()).toBe(200);
    const versionAfter = (
      (await pulseAfterRes.json()) as { data: { version: string } }
    ).data.version;
    expect(versionAfter).not.toBe(versionBefore);
    await memberCtx.close();

    // 5. Summary Tab (/reports) shows exact 3,100.00 balance (3000 + 1000 - 500 - 400) & creator closes the group
    await page.goto(`/funds/${fundId}/reports`);
    await expect(page.getByText("฿3,100.00").first()).toBeVisible();

    await page
      .getByRole("button", { name: "ยืนยันกระทบยอดและปิดกลุ่ม (จบทริป)" })
      .click();
    await expect(
      page.getByText("บันทึกการปิดกองทุนเรียบร้อยแล้ว")
    ).toBeVisible();

    // Verify group shows "ปิดกลุ่มแล้ว" in /groups
    await page.goto("/groups");
    await expect(page.getByText(groupName)).toBeVisible();
    await expect(page.getByText("ปิดกลุ่มแล้ว").first()).toBeVisible();

    // 6. Creator permanently deletes the group via Settings UI (verifying clean FK deletion even with ledger + closing!)
    await page.goto(`/funds/${fundId}/settings`);
    await page.getByRole("button", { name: "ลบกลุ่มนี้" }).click();
    await page.getByRole("button", { name: "ยืนยันลบกลุ่มถาวร" }).click();
    await expect(page).toHaveURL(/\/groups$/);
    await expect(page.getByText(groupName)).toHaveCount(0);

    await ctx.close();
  });
});
