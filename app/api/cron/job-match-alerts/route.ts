import prisma from "@/lib/db/prisma";
import { createNotification } from "@/lib/notifications/create";
import { selectJobMatchNotifications, type CandidateInput } from "@/lib/jobs/match-alerts";
import type { MatchFeedJob } from "@/lib/jobs/match-feed";

const WINDOW_MS = 48 * 60 * 60 * 1000;
const JOB_LINK_PREFIX = "/jobs/";

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const authHeader = req.headers.get("authorization");
  if (!secret || authHeader !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 });
  }

  const since = new Date(Date.now() - WINDOW_MS);
  const jobs = await prisma.jobDescription.findMany({
    where: { isPublic: true, NOT: { skills: "" }, createdAt: { gte: since } },
    select: { id: true, title: true, company: true, skills: true, createdAt: true },
  });
  if (jobs.length === 0) return Response.json({ sent: 0 });

  const users = await prisma.user.findMany({
    where: { role: "CANDIDATE" },
    select: {
      id: true,
      cvs: {
        orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }],
        take: 1,
        select: { skills: { select: { name: true } } },
      },
    },
  });

  const candidates: CandidateInput[] = [];
  for (const u of users) {
    const skillNames = u.cvs[0]?.skills.map((s) => s.name) ?? [];
    if (skillNames.length === 0) continue;
    const [applied, notified] = await Promise.all([
      prisma.application.findMany({ where: { candidateId: u.id }, select: { jobId: true } }),
      prisma.notification.findMany({
        where: { userId: u.id, link: { startsWith: JOB_LINK_PREFIX } },
        select: { link: true },
      }),
    ]);
    const excludeJobIds = [
      ...applied.map((a) => a.jobId),
      ...notified.map((n) => n.link.slice(JOB_LINK_PREFIX.length)),
    ];
    candidates.push({ userId: u.id, skillNames, excludeJobIds });
  }

  const items = selectJobMatchNotifications(candidates, jobs as MatchFeedJob[], {
    minPercent: 60,
    perUserLimit: 3,
  });

  let sent = 0;
  for (const item of items) {
    try {
      await createNotification(item.userId, {
        message: `Tin mới khớp ${item.percent}%: "${item.title}"`,
        link: `/jobs/${item.jobId}`,
      });
      sent++;
    } catch {
      // lỗi 1 mục không chặn phần còn lại
    }
  }

  return Response.json({ sent });
}
