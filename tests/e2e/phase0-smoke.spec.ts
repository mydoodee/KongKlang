import { expect, test } from "@playwright/test";

test.describe("Phase 0 Foundation Smoke & Responsive Checks", () => {
  test("health endpoint confirms Neon PostgreSQL connectivity", async ({
    request,
  }) => {
    const response = await request.get("/api/health");
    expect(response.status()).toBe(200);
    const body = (await response.json()) as {
      data: { status: string; database: { connected: boolean } };
    };
    expect(body.data.status).toBe("ok");
    expect(body.data.database.connected).toBe(true);
  });

  test("unauthenticated access to /dashboard redirects to /login", async ({
    page,
  }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login$/);
    await expect(
      page.getByRole("heading", { name: "เข้าสู่ระบบ" })
    ).toBeVisible();
  });

  test("public pages have no horizontal overflow on current viewport", async ({
    page,
  }) => {
    for (const route of ["/", "/login", "/register", "/forgot-password"]) {
      await page.goto(route);
      const overflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth >
          document.documentElement.clientWidth
      );
      expect(overflow, `Horizontal overflow detected on ${route}`).toBe(false);
    }
  });

  test("full register -> dashboard -> logout -> login flow works end-to-end", async ({
    page,
  }) => {
    const uniqueEmail = `e2e.${Date.now()}.${Math.floor(Math.random() * 10000)}@kongklang.test`;
    const password = "KongKlang2026";
    const displayName = "ผู้ทดสอบระบบ";

    await page.goto("/register");
    await page.getByLabel("ชื่อที่แสดง").fill(displayName);
    await page.getByLabel("อีเมล").fill(uniqueEmail);
    await page.getByLabel("รหัสผ่าน", { exact: true }).fill(password);
    await page.getByLabel("ยืนยันรหัสผ่าน").fill(password);
    await page.getByRole("button", { name: "สมัครสมาชิก" }).click();

    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(
      page.getByRole("heading", { name: displayName })
    ).toBeVisible();

    const overflowDashboard = await page.evaluate(
      () =>
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth
    );
    expect(overflowDashboard).toBe(false);

    // Logout via visible mobile or desktop button
    const logoutButton = page
      .getByRole("button", { name: /ออกจากระบบ|ออก/ })
      .first();
    await logoutButton.click();
    await expect(page).toHaveURL(/\/login$/);

    // Login back in
    await page.getByLabel("อีเมล").fill(uniqueEmail);
    await page.getByLabel("รหัสผ่าน", { exact: true }).fill(password);
    await page.getByRole("button", { name: "เข้าสู่ระบบ" }).click();

    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(
      page.getByRole("heading", { name: displayName })
    ).toBeVisible();
  });
});
