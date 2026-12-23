import { test, expect } from "@playwright/test";
import { createUser, PASSWORD, prisma } from "./db";
import { login } from "./helpers";

test.afterAll(() => prisma.$disconnect());

test("pages render in the app font, not the browser default", async ({ page }) => {
  await page.goto("/login");
  const heading = page.getByRole("heading", { name: "Đăng nhập" });
  await expect(heading).toHaveCSS("font-family", /Be Vietnam Pro/);
  const loaded = await page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts].some((f) => f.family.includes("Be Vietnam Pro") && f.status === "loaded");
  });
  expect(loaded).toBe(true);
});

for (const role of ["CANDIDATE", "RECRUITER"] as const) {
  test(`the ${role} dashboard has no sideways scroll on a phone`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 });
    await login(page, (await createUser(role)).email, PASSWORD);
    await page.waitForLoadState("networkidle");
    // Poll: the layout is briefly wider while the page streams in.
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth))
      .toBe(0);
  });
}

test("the menu on a phone navigates and signs out", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await login(page, (await createUser("RECRUITER")).email, PASSWORD);

  const menuButton = page.getByRole("button", { name: "Mở menu" });
  await menuButton.click();
  await page.getByRole("menuitem", { name: "Ứng viên" }).click();
  await expect(page).toHaveURL("/candidates");

  await menuButton.click();
  await page.getByRole("menuitem", { name: "Đăng xuất" }).click();
  await expect(page).toHaveURL("/login");
});
