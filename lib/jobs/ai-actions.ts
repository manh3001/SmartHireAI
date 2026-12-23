"use server";

import { requireRole } from "@/lib/auth/session";
import { checkRateLimit } from "@/lib/security/ratelimit";
import { buildJdDraftPrompt } from "@/lib/ai/jd-draft-prompt";
import { requestJdDraft } from "@/lib/ai/request-jd-draft";
import { requestJdImprovement, type JdImprovement } from "@/lib/ai/jd-improve";
import { parseJobForm } from "./job-form";
import { mapDraftToForm, type JdFormValues } from "./jd-draft-map";

export async function draftJobDescription(
  input: { title: string; brief: string },
): Promise<{ ok: true; draft: JdFormValues } | { ok: false; error: string }> {
  const session = await requireRole("RECRUITER");
  const title = (input.title ?? "").trim();
  const brief = (input.brief ?? "").trim();
  if (!title) return { ok: false, error: "Vui lòng nhập tiêu đề vị trí trước" };
  if (!brief) return { ok: false, error: "Vui lòng nhập mô tả ngắn để AI soạn" };

  if (!(await checkRateLimit("ai", session.user.id)))
    return { ok: false, error: "Bạn thao tác quá nhanh, thử lại sau một phút" };

  try {
    const result = await requestJdDraft(buildJdDraftPrompt({ title, brief }));
    return { ok: true, draft: mapDraftToForm(result) };
  } catch {
    return { ok: false, error: "AI soạn thất bại, vui lòng thử lại" };
  }
}

const MAX_JD_LENGTH = 20_000;

/** Proposes a clearer description for the submitted form content. Saves nothing. */
export async function improveJobDescription(
  formData: FormData,
): Promise<{ ok: true; improvement: JdImprovement } | { ok: false; error: string }> {
  const session = await requireRole("RECRUITER");
  const parsed = parseJobForm(formData);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  if (parsed.data.rawText.length > MAX_JD_LENGTH)
    return { ok: false, error: "Mô tả quá dài để AI xử lý (tối đa 20.000 ký tự)" };

  if (!(await checkRateLimit("ai", session.user.id)))
    return { ok: false, error: "Bạn đã dùng hết lượt AI, vui lòng thử lại sau" };

  try {
    return { ok: true, improvement: await requestJdImprovement(parsed.data) };
  } catch (e) {
    console.error("[jd-improve] AI request failed:", e);
    return { ok: false, error: "AI cải thiện thất bại, vui lòng thử lại" };
  }
}
