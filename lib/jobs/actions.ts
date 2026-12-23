"use server";

import { redirect } from "next/navigation";
import { revalidateTag } from "next/cache";
import { CACHE_TAGS } from "@/lib/cache/tags";
import prisma from "@/lib/db/prisma";
import { requireUser, requireRole } from "@/lib/auth/session";
import { isEmailVerified } from "@/lib/auth/require-verified";
import { parseJobForm } from "./job-form";
import { notifyMatchingAlerts } from "./alert-notify";

/** Redirects on success, so a returned value is always an error. */
export async function createJobDescription(formData: FormData): Promise<{ error: string }> {
  const session = await requireRole("RECRUITER");

  const rec = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { emailVerified: true },
  });
  if (!isEmailVerified(rec)) redirect("/dashboard?verify=1");

  const parsed = parseJobForm(formData);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const job = await prisma.jobDescription.create({
    data: { ...parsed.data, userId: session.user.id, isPublic: true },
  });

  await notifyMatchingAlerts({
    id: job.id,
    userId: job.userId,
    title: job.title,
    company: job.company,
    rawText: job.rawText,
    location: job.location,
    skills: job.skills,
    category: job.category,
    employmentType: job.employmentType,
    experienceLevel: job.experienceLevel,
    salaryMin: job.salaryMin,
    salaryMax: job.salaryMax,
  });

  revalidateTag(CACHE_TAGS.jobs, "max");
  redirect("/dashboard");
}

/** Redirects on success. Does not notify job alerts again, since the job is not new. */
export async function updateJobDescription(
  jobId: string,
  formData: FormData,
): Promise<{ error: string }> {
  const session = await requireRole("RECRUITER");

  const parsed = parseJobForm(formData);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const { count } = await prisma.jobDescription.updateMany({
    where: { id: jobId, userId: session.user.id, isPublic: true },
    data: parsed.data,
  });
  if (count === 0) return { error: "Không tìm thấy tin tuyển dụng" };

  revalidateTag(CACHE_TAGS.dashboard, "max");
  revalidateTag(CACHE_TAGS.jobs, "max");
  redirect(`/jobs/${jobId}`);
}

export async function deleteJobDescription(formData: FormData): Promise<void> {
  const session = await requireUser();
  const id = String(formData.get("id") ?? "");
  await prisma.jobDescription.deleteMany({ where: { id, userId: session.user.id } });
  revalidateTag(CACHE_TAGS.dashboard, "max");
  revalidateTag(CACHE_TAGS.jobs, "max");
}
