import { auth } from "@/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Search } from "lucide-react";
import prisma from "@/lib/db/prisma";
import Navbar from "@/components/Navbar";
import JobFilters from "@/components/jobs/JobFilters";
import JobsBrowser from "@/components/jobs/JobsBrowser";
import ActiveFilters from "@/components/jobs/ActiveFilters";
import SortBar from "@/components/jobs/SortBar";
import { criteriaFromFilter } from "@/lib/jobs/alerts";
import SaveAlertButton from "@/components/jobs/SaveAlertButton";
import { searchJobs, jobFacets } from "@/lib/jobs/search";
import { parseJobSearchParams, type RawParams } from "@/lib/jobs/search-params";
import { resolveSort } from "@/lib/jobs/search-query";
import type { JobCardData } from "@/components/JobCard";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonVariants } from "@/components/ui/button";

export default async function JobsPage({
  searchParams,
}: {
  searchParams: Promise<RawParams>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const raw = await searchParams;
  const { filter, sort } = parseJobSearchParams(raw);
  const effectiveSort = resolveSort({ term: filter.term, sort });
  const hasTerm = !!filter.term;

  const [{ items: jobs, nextCursor }, facets] = await Promise.all([
    searchJobs({ ...filter, sort: effectiveSort, limit: 20 }),
    jobFacets(filter),
  ]);

  const isCandidate = session.user.role === "CANDIDATE";
  const savedJobIds = isCandidate
    ? (await prisma.savedJob.findMany({ where: { userId: session.user.id }, select: { jobId: true } })).map((s) => s.jobId)
    : [];

  const firstOf = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const hasAnyFilter = Object.keys(filter).some((k) => k !== "term") || hasTerm;

  return (
    <div className="flex min-h-full flex-col bg-muted/20">
      <Navbar />
      <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6">
        <h1 className="mb-4 text-2xl font-bold text-foreground">Tin tuyển dụng</h1>
        {isCandidate && (
          <div className="mb-4 flex flex-wrap items-center gap-4 text-sm">
            <Link href="/jobs/saved" className="text-primary hover:underline">Tin đã lưu</Link>
            <Link href="/jobs/recommendations" className="text-primary hover:underline">Gợi ý việc cho tôi</Link>
            <Link href="/jobs/alerts" className="text-primary hover:underline">Thông báo đã lưu</Link>
            <SaveAlertButton
              criteria={criteriaFromFilter({
                term: filter.term,
                employmentType: firstOf(filter.employmentType) as never,
                experienceLevel: firstOf(filter.experienceLevel) as never,
                salaryMillions: filter.salaryMinMillions ?? null,
                category: filter.category as never,
              })}
            />
          </div>
        )}
        <div className="grid gap-4 lg:grid-cols-[minmax(0,16rem)_1fr]">
          <aside className="lg:sticky lg:top-20 lg:self-start">
            <JobFilters
              defaults={{
                q: filter.term,
                type: (filter.employmentType as string[]) ?? [],
                level: (filter.experienceLevel as string[]) ?? [],
                workMode: (filter.workMode as string[]) ?? [],
                location: (filter.location as string[]) ?? [],
                category: filter.category,
                salaryMin: filter.salaryMinMillions != null ? String(filter.salaryMinMillions) : "",
                salaryMax: filter.salaryMaxMillions != null ? String(filter.salaryMaxMillions) : "",
                posted: filter.postedWithinDays != null ? String(filter.postedWithinDays) : "",
              }}
              facets={facets}
            />
          </aside>
          <div>
            <ActiveFilters raw={raw} />
            <SortBar raw={raw} current={effectiveSort} hasTerm={hasTerm} />
            {jobs.length === 0 ? (
              <EmptyState
                icon={<Search className="h-10 w-10" />}
                title="Không tìm thấy tin nào"
                description="Thử thay đổi từ khoá hoặc xoá bộ lọc."
                action={
                  hasAnyFilter ? (
                    <Link href="/jobs" className={buttonVariants({ variant: "outline", size: "sm" })}>Xoá bộ lọc</Link>
                  ) : undefined
                }
              />
            ) : (
              <JobsBrowser
                jobs={jobs as JobCardData[]}
                initialCursor={nextCursor}
                searchInput={{ ...filter, sort: effectiveSort, limit: 20 }}
                savedJobIds={savedJobIds}
                isCandidate={isCandidate}
              />
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
