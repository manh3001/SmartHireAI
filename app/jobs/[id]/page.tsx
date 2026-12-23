import { auth } from "@/auth";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Link from "next/link";
import prisma from "@/lib/db/prisma";
import Navbar from "@/components/Navbar";
import { buttonVariants } from "@/components/ui/button";
import EvaluateFromJob from "./EvaluateFromJob";
import SkillMatchCard from "@/components/jobs/SkillMatch";
import CvPicker from "@/components/jobs/CvPicker";
import SkillGap from "@/components/jobs/SkillGap";
import { pickCvId } from "@/lib/cv/pick";
import { computeSkillMatch, parseSkillList } from "@/lib/skills/match";
import { composeJdText } from "@/lib/jobs/job-fields";
import JobDetail from "@/components/jobs/JobDetail";
import SaveJobButton from "../SaveJobButton";
import { absoluteUrl } from "@/lib/seo/url";
import { metaDescription } from "@/lib/seo/job-seo";
import { buildJobPostingJsonLd } from "@/lib/seo/job-jsonld";
import { serializeJsonLd } from "@/lib/seo/json-ld";
import ViewTracker from "@/components/jobs/ViewTracker";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const job = await prisma.jobDescription.findFirst({
    where: { id, isPublic: true },
    select: { title: true, company: true, rawText: true },
  });
  if (!job) return { title: "Không tìm thấy tin" };
  const title = `${job.title || "Tin tuyển dụng"} tại ${job.company || "Nhà tuyển dụng"}`;
  const description = metaDescription(job.rawText);
  const url = absoluteUrl(`/jobs/${id}`);
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, type: "article", url },
  };
}

export default async function JobDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ cv?: string }>;
}) {
  const { id } = await params;
  const { cv } = await searchParams;
  const session = await auth();

  const job = await prisma.jobDescription.findFirst({
    where: { id, isPublic: true },
    select: {
      id: true, title: true, company: true, rawText: true, userId: true,
      location: true, employmentType: true, experienceLevel: true, skills: true,
      salaryMin: true, salaryMax: true, salaryNegotiable: true, createdAt: true,
      viewCount: true,
    },
  });
  if (!job) notFound();

  const isCandidate = session?.user?.role === "CANDIDATE";
  const isOwnerRecruiter =
    session?.user?.role === "RECRUITER" && job.userId === session.user.id;
  const cvs = isCandidate
    ? await prisma.cV.findMany({
        where: { userId: session.user.id },
        orderBy: { updatedAt: "desc" },
        select: { id: true, title: true },
      })
    : [];
  const selectedCvId = pickCvId(cv, cvs.map((c) => c.id));
  const sourceCv = isCandidate
    ? selectedCvId
      ? await prisma.cV.findFirst({
          where: { id: selectedCvId, userId: session.user.id },
          select: { id: true, skills: { select: { name: true } } },
        })
      : await prisma.cV.findFirst({
          where: { userId: session.user.id },
          orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }],
          select: { id: true, skills: { select: { name: true } } },
        })
    : null;
  const candidateSkillNames = sourceCv?.skills.map((s) => s.name) ?? [];
  const skillMatch = computeSkillMatch(candidateSkillNames, parseSkillList(job.skills ?? ""));

  const applied = isCandidate
    ? await prisma.application.findFirst({
        where: { jobId: job.id, candidateId: session.user.id },
        select: { id: true },
      })
    : null;

  const savedJob = isCandidate
    ? await prisma.savedJob.findFirst({
        where: { jobId: job.id, userId: session.user.id },
        select: { id: true },
      })
    : null;

  const companyProfile = await prisma.companyProfile.findUnique({
    where: { userId: job.userId },
    select: { id: true },
  });

  const actionSlot = (
    <div className="flex flex-wrap gap-3">
      {!session?.user && (
        <Link href="/login" className={buttonVariants()}>
          Đăng nhập để ứng tuyển
        </Link>
      )}
      {isCandidate && (
        applied ? (
          <Link href="/applications" className={buttonVariants({ variant: "outline" })}>
            Bạn đã ứng tuyển — xem đơn của tôi
          </Link>
        ) : (
          <Link href={`/jobs/${job.id}/apply`} className={buttonVariants()}>
            Ứng tuyển ngay
          </Link>
        )
      )}
      {isCandidate && <SaveJobButton jobId={job.id} initialSaved={!!savedJob} />}
      {isCandidate && (
        <Link href={`/jobs/${job.id}/interview-practice`} className={buttonVariants({ variant: "outline" })}>
          Phỏng vấn thử
        </Link>
      )}
      {isOwnerRecruiter && (
        <Link href={`/jobs/${job.id}/applicants`} className={buttonVariants()}>
          Xem ứng viên đã nộp
        </Link>
      )}
      {isOwnerRecruiter && (
        <Link href={`/jobs/${job.id}/edit`} className={buttonVariants({ variant: "outline" })}>
          Sửa tin
        </Link>
      )}
      {companyProfile && (
        <Link href={`/companies/${companyProfile.id}`} className="self-center text-sm text-primary hover:underline">
          Xem trang công ty →
        </Link>
      )}
    </div>
  );

  return (
    <div className="flex min-h-full flex-col bg-muted/20">
      <Navbar />
      <main className="mx-auto w-full max-w-3xl flex-1 p-4 sm:p-6">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: serializeJsonLd(buildJobPostingJsonLd(job, absoluteUrl(`/jobs/${job.id}`))),
          }}
        />
        <Link href="/jobs" className="text-sm text-primary hover:underline">← Về danh sách</Link>
        <p className="mt-2 text-xs text-muted-foreground">{job.viewCount} lượt xem</p>
        <ViewTracker jobId={job.id} />
        <div className="mt-3">
          <JobDetail job={job} action={actionSlot} />
        </div>

        {isCandidate && (
          <CvPicker jobId={job.id} cvs={cvs} selectedCvId={sourceCv?.id} />
        )}
        {isCandidate && (
          <SkillMatchCard
            match={skillMatch}
            emptyPrompt={
              candidateSkillNames.length === 0 ? (
                <>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Thêm kỹ năng vào CV để xem độ khớp với tin này.
                  </p>
                  <Link
                    href={sourceCv ? `/cv/${sourceCv.id}` : "/dashboard"}
                    className="mt-2 inline-block text-primary hover:underline"
                  >
                    Cập nhật CV →
                  </Link>
                </>
              ) : undefined
            }
          />
        )}
        {isCandidate && candidateSkillNames.length > 0 && (
          <SkillGap missing={skillMatch.missing} />
        )}
        {isCandidate && (
          <EvaluateFromJob
            jobId={job.id}
            jdText={composeJdText(job)}
            jdTitle={job.title}
            jdCompany={job.company}
            cvs={cvs}
          />
        )}
      </main>
    </div>
  );
}
