import { test, expect, type Page } from "@playwright/test";
import { generateTotp } from "../lib/auth/totp";
import { createUser, PASSWORD, prisma } from "./db";
import { login, submitCredentials } from "./helpers";
import { E2E_BASE_URL } from "./env";

test.afterAll(() => prisma.$disconnect());

/** Signs in, enables 2FA in the settings page, then drops the session. */
async function enableTwoFactor(page: Page, email: string) {
  await login(page, email, PASSWORD);
  await page.goto("/settings/security");
  const secretBox = page.locator("main code");
  // The first click can land before hydration, so retry until the secret shows up.
  await expect(async () => {
    if (!(await secretBox.isVisible())) {
      await page.getByRole("button", { name: "Bật 2FA" }).click({ timeout: 2000 });
    }
    await expect(secretBox).toBeVisible({ timeout: 5000 });
  }).toPass({ timeout: 20000 });

  const secret = (await secretBox.innerText()).trim();
  await page.getByPlaceholder("Nhập mã 6 số để xác nhận").fill(generateTotp(secret));
  await page.getByRole("button", { name: "Xác nhận & bật" }).click();

  const codes = page.locator("main ul.font-mono li");
  await expect(codes).toHaveCount(10);
  const backupCodes = await codes.allInnerTexts();
  await page.context().clearCookies();
  return { secret, backupCodes };
}

async function submitCode(page: Page, code: string) {
  await page.fill('[name="code"]', code);
  await page.getByRole("button", { name: "Xác nhận" }).click();
}

test("2FA: login asks for a code, rejects a wrong one and accepts a valid one", async ({ page }) => {
  const user = await createUser();
  const { secret } = await enableTwoFactor(page, user.email);

  await submitCredentials(page, user.email, PASSWORD);
  await submitCode(page, "not-a-code");
  await expect(page.getByText("Mã xác thực không đúng")).toBeVisible();

  await submitCode(page, generateTotp(secret));
  await expect(page).toHaveURL("/dashboard");
});

test("2FA: a backup code works only once", async ({ page }) => {
  const user = await createUser();
  const { backupCodes } = await enableTwoFactor(page, user.email);

  await submitCredentials(page, user.email, PASSWORD);
  await submitCode(page, backupCodes[0]);
  await expect(page).toHaveURL("/dashboard");

  await page.context().clearCookies();
  await submitCredentials(page, user.email, PASSWORD);
  await submitCode(page, backupCodes[0]);
  await expect(page.getByText("Mã xác thực không đúng")).toBeVisible();
});

test("2FA: the server refuses a password-only sign-in that skips the code step", async ({ page }) => {
  const signInDirectly = async (email: string) => {
    await page.context().clearCookies();
    const { csrfToken } = await (await page.request.get("/api/auth/csrf")).json();
    await page.request.post("/api/auth/callback/credentials", {
      form: { csrfToken, email, password: PASSWORD, callbackUrl: E2E_BASE_URL },
      maxRedirects: 0,
    });
    return (await page.request.get("/api/auth/session")).json();
  };

  // Control: the same request signs in a user without 2FA.
  const plainUser = await createUser();
  expect((await signInDirectly(plainUser.email))?.user?.email).toBe(plainUser.email);

  const user = await createUser();
  await page.context().clearCookies();
  await enableTwoFactor(page, user.email);
  expect(await signInDirectly(user.email)).toBeNull();
});

test("2FA: after disabling it, the password alone is enough", async ({ page }) => {
  const user = await createUser();
  const { secret, backupCodes } = await enableTwoFactor(page, user.email);

  await submitCredentials(page, user.email, PASSWORD);
  await submitCode(page, generateTotp(secret));
  await expect(page).toHaveURL("/dashboard");

  await page.goto("/settings/security");
  const codeInput = page.getByPlaceholder("Nhập mã (TOTP hoặc dự phòng)");
  await page.waitForLoadState("networkidle");
  await expect(page.getByText("Còn 10 mã dự phòng.")).toBeVisible();
  await codeInput.fill(backupCodes[1]);
  await page.getByRole("button", { name: "Tắt 2FA" }).click();
  await expect(page.getByRole("button", { name: "Bật 2FA" })).toBeVisible();

  await page.context().clearCookies();
  await login(page, user.email, PASSWORD);
});
