import { test, expect } from "@playwright/test";
import { createUser, PASSWORD, prisma } from "./db";
import { login } from "./helpers";

test.afterAll(() => prisma.$disconnect());

async function saveJobs(userId: string, titles: string[]) {
  const recruiter = await createUser("RECRUITER");
  const ids: string[] = [];
  for (const title of titles) {
    const job = await prisma.jobDescription.create({
      data: { userId: recruiter.id, title, company: "Acme", rawText: "Text", skills: "React", isPublic: true },
    });
    await prisma.savedJob.create({ data: { userId, jobId: job.id } });
    ids.push(job.id);
  }
  return ids;
}

test("a note is kept, and removing the job asks before deleting it", async ({ page }) => {
  const user = await createUser("CANDIDATE");
  await saveJobs(user.id, ["Alpha"]);
  await login(page, user.email, PASSWORD);
  await page.goto("/jobs/saved");

  await page.getByText("Ghi chú của bạn").click();
  await page.getByLabel("Ghi chú cho tin Alpha").fill("Hỏi về thưởng");
  await page.getByRole("button", { name: "Lưu ghi chú" }).click();
  await expect(page.getByText("Đã lưu ghi chú")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Ghi chú cho tin Alpha")).toHaveValue("Hỏi về thưởng");

  const removeButton = page.getByRole("button", { name: "Bỏ lưu tin" });
  page.once("dialog", (dialog) => dialog.dismiss());
  await removeButton.click();
  await expect(removeButton).toBeEnabled();
  expect(await prisma.savedJob.count({ where: { userId: user.id } })).toBe(1);

  page.once("dialog", (dialog) => dialog.accept());
  await removeButton.click();
  await expect(page.getByText("Chưa lưu tin nào")).toBeVisible();
  expect(await prisma.savedJob.count({ where: { userId: user.id } })).toBe(0);
});

test("up to three saved jobs can be compared", async ({ page }) => {
  const user = await createUser("CANDIDATE");
  await prisma.cV.create({ data: { userId: user.id, title: "CV", skills: { create: { name: "React" } } } });
  await saveJobs(user.id, ["Alpha", "Beta", "Gamma", "Delta"]);
  await login(page, user.email, PASSWORD);
  await page.goto("/jobs/saved");

  for (const title of ["Beta", "Alpha", "Gamma"]) await page.getByLabel(`So sánh ${title}`).check();
  await expect(page.getByLabel("So sánh Delta")).toBeDisabled();
  await page.getByLabel("So sánh Gamma").uncheck();
  await page.getByRole("link", { name: "Xem so sánh" }).click();

  await expect(page.getByRole("heading", { name: "So sánh tin đã lưu" })).toBeVisible();
  await expect(page.getByRole("columnheader")).toHaveText(["Tin", "Beta", "Alpha"]);

  await page.setViewportSize({ width: 360, height: 780 });
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
});

test("another candidate cannot open the comparison or read the notes", async ({ page }) => {
  const owner = await createUser("CANDIDATE");
  const ids = await saveJobs(owner.id, ["Alpha", "Beta"]);
  await prisma.savedJob.updateMany({ where: { userId: owner.id }, data: { note: "Private note" } });

  const other = await createUser("CANDIDATE");
  await prisma.savedJob.createMany({ data: ids.map((jobId) => ({ userId: other.id, jobId })) });
  await login(page, other.email, PASSWORD);
  await page.goto(`/jobs/saved/compare?ids=${ids.join(",")}`);
  await expect(page.getByRole("columnheader", { name: "Alpha" })).toBeVisible();
  await expect(page.getByText("Private note")).toHaveCount(0);

  await prisma.savedJob.deleteMany({ where: { userId: other.id } });
  await page.reload();
  await expect(page).toHaveURL("/jobs/saved");
  await expect(page.getByText("Chưa lưu tin nào")).toBeVisible();
});
