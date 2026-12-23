import { test, expect, type Page } from "@playwright/test";
import { generateToken } from "../lib/auth/tokens";
import { createUser, PASSWORD, prisma } from "./db";
import { login, submitCredentials, waitForHydration } from "./helpers";

const NEW_PASSWORD = "newpassword456";
const GENERIC_MESSAGE = "Nếu email tồn tại, chúng tôi đã gửi liên kết đặt lại mật khẩu.";

test.afterAll(() => prisma.$disconnect());

async function requestReset(page: Page, email: string) {
  await page.goto("/forgot-password");
  await waitForHydration(page);
  await page.fill('[name="email"]', email);
  await page.click('button[type="submit"]');
  await expect(page.getByText(GENERIC_MESSAGE)).toBeVisible();
}

async function submitNewPassword(page: Page, token: string, password: string) {
  await page.goto(`/reset-password?token=${token}`);
  await waitForHydration(page);
  await page.fill('[name="password"]', password);
  await page.click('button[type="submit"]');
}

/**
 * Only the token hash is stored and the raw token exists only in the email.
 * Swap in a known token on the row the app created to stand in for opening that email.
 */
async function readResetToken(userId: string): Promise<string> {
  const row = await prisma.authToken.findFirstOrThrow({
    where: { userId, purpose: "PASSWORD_RESET", usedAt: null },
  });
  const { raw, hash } = generateToken();
  await prisma.authToken.update({ where: { id: row.id }, data: { tokenHash: hash } });
  return raw;
}

test("password reset: changes the password, revokes sessions and works only once", async ({
  page,
  browser,
}) => {
  const user = await createUser();
  const otherContext = await browser.newContext();
  const otherDevice = await otherContext.newPage();
  await login(otherDevice, user.email, PASSWORD);

  await requestReset(page, user.email);
  const token = await readResetToken(user.id);
  await submitNewPassword(page, token, NEW_PASSWORD);
  await expect(page.getByText("Đặt lại mật khẩu thành công")).toBeVisible();

  // The session opened before the reset is no longer accepted.
  await otherDevice.goto("/dashboard");
  await expect(otherDevice).toHaveURL(/\/login/);
  await otherContext.close();

  await submitCredentials(page, user.email, PASSWORD);
  await expect(page.getByText("Email hoặc mật khẩu không đúng")).toBeVisible();
  await login(page, user.email, NEW_PASSWORD);

  await submitNewPassword(page, token, "anotherpass789");
  await expect(page.getByText("Liên kết đã được sử dụng.")).toBeVisible();
});

test("password reset: rejects an expired link", async ({ page }) => {
  const user = await createUser();
  const { raw, hash } = generateToken();
  await prisma.authToken.create({
    data: {
      userId: user.id,
      purpose: "PASSWORD_RESET",
      tokenHash: hash,
      expiresAt: new Date(Date.now() - 1000),
    },
  });

  await submitNewPassword(page, raw, NEW_PASSWORD);
  await expect(page.getByText("Liên kết đã hết hạn.")).toBeVisible();
  await login(page, user.email, PASSWORD);
});

test("password reset: does not reveal whether an email is registered", async ({ page }) => {
  // requestReset asserts the same message that a registered email gets.
  await requestReset(page, "nobody@e2e.test");
});
