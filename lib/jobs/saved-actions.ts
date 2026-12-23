"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import prisma from "@/lib/db/prisma";
import { auth } from "@/auth";
import { CACHE_TAGS } from "@/lib/cache/tags";
import { MAX_NOTE_LENGTH } from "./saved-note";

/**
 * Saves or unsaves a job. Unsaving deletes the note, so a job with a note is only removed when
 * `discardNote` is true; otherwise the result has `hasNote` and nothing changes.
 */
export async function toggleSaveJob(
  jobId: string,
  discardNote = false,
): Promise<{ ok: true; saved: boolean } | { ok: false; error: string; hasNote?: true }> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return { ok: false, error: "Chưa đăng nhập" };
  if (session.user.role !== "CANDIDATE")
    return { ok: false, error: "Chỉ ứng viên mới lưu tin" };

  const job = await prisma.jobDescription.findFirst({
    where: { id: jobId, isPublic: true },
    select: { id: true },
  });
  if (!job) return { ok: false, error: "Không tìm thấy tin tuyển dụng" };

  const existing = await prisma.savedJob.findUnique({
    where: { userId_jobId: { userId, jobId } },
    select: { id: true, note: true },
  });

  let saved: boolean;
  if (existing) {
    if (existing.note && !discardNote)
      return { ok: false, hasNote: true, error: "Tin này có ghi chú của bạn" };
    await prisma.savedJob.delete({ where: { id: existing.id } });
    saved = false;
  } else {
    await prisma.savedJob.create({ data: { userId, jobId } });
    saved = true;
  }

  revalidateTag(CACHE_TAGS.jobs, "max");
  return { ok: true, saved };
}

export async function saveJobNote(
  jobId: string,
  note: string,
): Promise<{ ok: true; note: string } | { ok: false; error: string }> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return { ok: false, error: "Chưa đăng nhập" };

  const trimmed = String(note).trim();
  if (trimmed.length > MAX_NOTE_LENGTH)
    return { ok: false, error: `Ghi chú tối đa ${MAX_NOTE_LENGTH} ký tự` };

  const { count } = await prisma.savedJob.updateMany({
    where: { userId, jobId: String(jobId) },
    data: { note: trimmed },
  });
  if (count === 0) return { ok: false, error: "Tin này không còn trong danh sách đã lưu" };

  revalidatePath("/jobs/saved");
  return { ok: true, note: trimmed };
}
