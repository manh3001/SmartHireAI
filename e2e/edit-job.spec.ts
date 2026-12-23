import { test, expect } from "@playwright/test";
import { createUser, PASSWORD, prisma } from "./db";
import { login, waitForHydration } from "./helpers";

test.afterAll(() => prisma.$disconnect());

const createJob = (userId: string, rawText = "Original description") =>
  prisma.jobDescription.create({
    data: { userId, title: "E2E Developer", company: "E2E Corp", rawText, salaryMin: 15_250_000, isPublic: true },
  });

test("edit job: the owner edits a job from the dashboard", async ({ page }) => {
  const owner = await createUser("RECRUITER");
  const job = await createJob(owner.id);
  await login(page, owner.email, PASSWORD);

  await page.getByRole("link", { name: "Sửa tin E2E Developer" }).click();
  await expect(page).toHaveURL(`/jobs/${job.id}/edit`);
  await waitForHydration(page);
  const description = page.getByLabel("Mô tả công việc (JD)");
  await expect(description).toHaveValue("Original description");

  await description.fill("Updated description");
  await page.getByLabel("Địa điểm").fill("Đà Nẵng");
  await page.getByRole("button", { name: "Lưu thay đổi" }).click();

  await expect(page).toHaveURL(`/jobs/${job.id}`);
  await expect(page.getByRole("main")).toContainText("Updated description");
  const saved = await prisma.jobDescription.findUniqueOrThrow({ where: { id: job.id } });
  expect(saved).toMatchObject({ location: "Đà Nẵng", salaryMin: 15_250_000, company: "E2E Corp" });
});

test("edit job: another recruiter cannot open the edit page", async ({ page }) => {
  const job = await createJob((await createUser("RECRUITER")).id);
  const other = await createUser("RECRUITER");
  await login(page, other.email, PASSWORD);

  await page.goto(`/jobs/${job.id}/edit`);
  await expect(page.getByText("Tin tuyển dụng không tồn tại")).toBeVisible();
  await expect(page.getByRole("button", { name: "Lưu thay đổi" })).toHaveCount(0);
});

test("job page: a hostile description cannot inject HTML through JSON-LD", async ({ page }) => {
  const payload = '</script><img id="injected" src="x">';
  const job = await createJob((await createUser("RECRUITER")).id, payload);

  await page.goto(`/jobs/${job.id}`);
  await expect(page.getByRole("main")).toContainText(payload);
  await expect(page.locator("#injected")).toHaveCount(0);
});
