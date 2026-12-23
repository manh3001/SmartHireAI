import { describe, it, expect, vi, beforeEach } from "vitest";

const { updateMany, checkRateLimit, requestJdImprovement, notifyMatchingAlerts } = vi.hoisted(() => ({
  updateMany: vi.fn(),
  checkRateLimit: vi.fn(),
  requestJdImprovement: vi.fn(),
  notifyMatchingAlerts: vi.fn(),
}));
vi.mock("@/lib/db/prisma", () => ({ default: { jobDescription: { updateMany } } }));
vi.mock("@/lib/auth/session", () => ({
  requireRole: vi.fn(async () => ({ user: { id: "owner" } })),
  requireUser: vi.fn(),
}));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`redirect:${url}`);
  },
}));
vi.mock("next/cache", () => ({ revalidateTag: vi.fn() }));
vi.mock("@/lib/jobs/alert-notify", () => ({ notifyMatchingAlerts }));
vi.mock("@/lib/security/ratelimit", () => ({ checkRateLimit }));
vi.mock("@/lib/ai/jd-improve", async (original) => ({
  ...(await original<typeof import("@/lib/ai/jd-improve")>()),
  requestJdImprovement,
}));

import { updateJobDescription } from "../actions";
import { improveJobDescription } from "../ai-actions";

function form(fields: Record<string, string> = {}) {
  const fd = new FormData();
  for (const [k, v] of Object.entries({ title: "Dev", rawText: "Mô tả", ...fields })) fd.set(k, v);
  return fd;
}

beforeEach(() => {
  vi.clearAllMocks();
  checkRateLimit.mockResolvedValue(true);
});

describe("updateJobDescription", () => {
  it("only updates a job owned by the current user, without notifying alerts", async () => {
    updateMany.mockResolvedValue({ count: 1 });
    await expect(updateJobDescription("j1", form())).rejects.toThrow("redirect:/jobs/j1");
    expect(updateMany.mock.calls[0][0].where).toEqual({ id: "j1", userId: "owner", isPublic: true });
    expect(notifyMatchingAlerts).not.toHaveBeenCalled();
  });

  it("returns an error when the job is missing or belongs to someone else", async () => {
    updateMany.mockResolvedValue({ count: 0 });
    expect(await updateJobDescription("j1", form())).toEqual({ error: "Không tìm thấy tin tuyển dụng" });
  });

  it("does not touch the database when the input is invalid", async () => {
    const r = await updateJobDescription("j1", form({ salaryMin: "30", salaryMax: "10" }));
    expect(r.error).toContain("Lương tối thiểu");
    expect(updateMany).not.toHaveBeenCalled();
  });
});

describe("improveJobDescription", () => {
  it("returns the proposal without saving it", async () => {
    const improvement = { description: "Rõ hơn", changes: [], missingInfo: ["Quyền lợi"] };
    requestJdImprovement.mockResolvedValue(improvement);
    expect(await improveJobDescription(form())).toEqual({ ok: true, improvement });
    expect(updateMany).not.toHaveBeenCalled();
  });

  it("does not call the AI when rate limited or when the description is too long", async () => {
    expect((await improveJobDescription(form({ rawText: "a".repeat(20_001) }))).ok).toBe(false);
    checkRateLimit.mockResolvedValue(false);
    expect((await improveJobDescription(form())).ok).toBe(false);
    expect(requestJdImprovement).not.toHaveBeenCalled();
  });

  it("turns an AI failure into a message", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    requestJdImprovement.mockRejectedValue(new Error("boom"));
    expect(await improveJobDescription(form())).toEqual({
      ok: false,
      error: "AI cải thiện thất bại, vui lòng thử lại",
    });
  });
});
