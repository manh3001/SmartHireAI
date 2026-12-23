import { redirect } from "next/navigation";
import Link from "next/link";
import { auth } from "@/auth";
import prisma from "@/lib/db/prisma";
import Navbar from "@/components/Navbar";
import JobCompareTable from "@/components/jobs/JobCompareTable";
import { MIN_COMPARE, parseCompareIds } from "@/lib/jobs/compare";

export default async function CompareSavedJobsPage({
  searchParams,
}: {
  searchParams: Promise<{ ids?: string | string[] }>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  if (session.user.role !== "CANDIDATE") redirect("/jobs");

  const ids = parseCompareIds((await searchParams).ids);
  const [saved, cv] = await Promise.all([
    prisma.savedJob.findMany({
      where: { userId: session.user.id, jobId: { in: ids }, job: { isPublic: true } },
      select: {
        note: true,
        job: {
          select: {
            id: true, title: true, company: true, location: true, workMode: true,
            employmentType: true, experienceLevel: true, skills: true,
            salaryMin: true, salaryMax: true, salaryNegotiable: true,
          },
        },
      },
    }),
    prisma.cV.findFirst({
      where: { userId: session.user.id },
      orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }],
      select: { skills: { select: { name: true } } },
    }),
  ]);
  if (saved.length < MIN_COMPARE) redirect("/jobs/saved");

  // Keep the order in which the candidate picked the jobs.
  const jobs = saved
    .map(({ job, note }) => ({ ...job, note }))
    .sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
  const cvSkills = cv?.skills.map((s) => s.name) ?? [];

  return (
    <div className="flex min-h-full flex-col bg-muted/20">
      <Navbar />
      <main className="mx-auto w-full max-w-5xl flex-1 p-6">
        <Link href="/jobs/saved" className="text-sm text-primary hover:underline">← Về tin đã lưu</Link>
        <h1 className="mt-2 text-2xl font-bold text-foreground">So sánh tin đã lưu</h1>
        <p className="mt-1 mb-4 text-sm text-muted-foreground">
          {cvSkills.length > 0
            ? "Kỹ năng có dấu tích là kỹ năng đã có trong CV mặc định của bạn."
            : "Thêm kỹ năng vào CV để biết bạn khớp bao nhiêu kỹ năng của từng tin."}
        </p>
        <JobCompareTable jobs={jobs} cvSkills={cvSkills} />
      </main>
    </div>
  );
}
