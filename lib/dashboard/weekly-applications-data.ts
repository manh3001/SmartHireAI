import prisma from "@/lib/db/prisma";
import { computeWeeklyApplications, trendStart, type WeeklyApplications } from "./weekly-applications";

export async function getWeeklyApplications(recruiterId: string): Promise<WeeklyApplications> {
  const now = new Date();
  const applications = await prisma.application.findMany({
    where: { job: { userId: recruiterId }, createdAt: { gte: trendStart(now) } },
    select: { createdAt: true },
  });
  return computeWeeklyApplications(
    applications.map((a) => a.createdAt),
    now,
  );
}
