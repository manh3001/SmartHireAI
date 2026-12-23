import { test, expect } from "@playwright/test";

for (const path of ["/", "/login", "/jobs", "/salaries", "/blog", "/page-that-does-not-exist"]) {
  test(`CSP: ${path} loads without blocked scripts or page errors`, async ({ page }) => {
    const problems: string[] = [];
    page.on("console", (m) => {
      if (m.type() === "error" && m.text().includes("Content Security Policy")) problems.push(m.text());
    });
    page.on("pageerror", (e) => problems.push(e.message));

    const response = await page.goto(path);
    await page.waitForLoadState("networkidle");

    expect(response?.headers()["content-security-policy"]).toMatch(/script-src 'self' 'nonce-[^']+'/);
    expect(problems).toEqual([]);
  });
}

test("CSP: the nonce changes on every request", async ({ request }) => {
  const csp = async () => (await request.get("/login")).headers()["content-security-policy"];
  expect(await csp()).not.toBe(await csp());
});
