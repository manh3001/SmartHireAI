import { test, expect } from "@playwright/test";
import { createUser, PASSWORD, prisma } from "./db";
import { login } from "./helpers";

test.afterAll(() => prisma.$disconnect());

test("the dashboard charts weekly applications for the recruiter's own jobs", async ({ page }) => {
  const recruiter = await createUser("RECRUITER");
  const otherRecruiter = await createUser("RECRUITER");
  const candidate = await createUser("CANDIDATE");
  const cv = await prisma.cV.create({ data: { userId: candidate.id, title: "CV" } });
  const tenDaysAgo = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000);

  for (const [userId, createdAt] of [
    [recruiter.id, new Date()],
    [recruiter.id, new Date()],
    [recruiter.id, tenDaysAgo],
    [otherRecruiter.id, new Date()],
  ] as const) {
    const job = await prisma.jobDescription.create({ data: { userId, title: "Job", rawText: "Text" } });
    await prisma.application.create({
      data: { jobId: job.id, candidateId: candidate.id, cvId: cv.id, cvSnapshot: {}, createdAt },
    });
  }

  await login(page, recruiter.email, PASSWORD);
  const chart = page.getByRole("region", { name: "Đơn ứng tuyển theo tuần" });
  await expect(chart).toContainText("2 đơn trong 7 ngày qua, nhiều hơn 1 so với 7 ngày trước đó");

  const thisWeek = chart.getByRole("button", { name: /^Tuần này.*: 2 đơn$/ });
  const details = thisWeek.getByText("2 đơn");
  await expect(details).toBeHidden();
  await thisWeek.focus();
  await expect(details).toBeVisible();

  await chart.getByText("Xem bảng số liệu").click();
  await expect(chart.getByRole("row", { name: /tuần này\) 2$/ })).toBeVisible();
});
