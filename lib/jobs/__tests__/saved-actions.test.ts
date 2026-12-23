import { beforeEach, describe, expect, it, vi } from "vitest";

const { auth, savedJob, jobDescription } = vi.hoisted(() => ({
  auth: vi.fn(),
  savedJob: { findUnique: vi.fn(), create: vi.fn(), delete: vi.fn(), updateMany: vi.fn() },
  jobDescription: { findFirst: vi.fn() },
}));
vi.mock("@/auth", () => ({ auth }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }));
vi.mock("@/lib/db/prisma", () => ({ default: { savedJob, jobDescription } }));

import { saveJobNote, toggleSaveJob } from "../saved-actions";

beforeEach(() => {
  vi.clearAllMocks();
  auth.mockResolvedValue({ user: { id: "u1", role: "CANDIDATE" } });
  jobDescription.findFirst.mockResolvedValue({ id: "j1" });
});

describe("toggleSaveJob", () => {
  it("removes a saved job without a note right away", async () => {
    savedJob.findUnique.mockResolvedValue({ id: "s1", note: "" });
    expect(await toggleSaveJob("j1")).toEqual({ ok: true, saved: false });
    expect(savedJob.delete).toHaveBeenCalledOnce();
  });

  it("keeps a job with a note until the candidate confirms", async () => {
    savedJob.findUnique.mockResolvedValue({ id: "s1", note: "Call back" });
    expect(await toggleSaveJob("j1")).toMatchObject({ ok: false, hasNote: true });
    expect(savedJob.delete).not.toHaveBeenCalled();

    expect(await toggleSaveJob("j1", true)).toEqual({ ok: true, saved: false });
    expect(savedJob.delete).toHaveBeenCalledOnce();
  });
});

describe("saveJobNote", () => {
  it("trims the note and updates only the caller's saved job", async () => {
    savedJob.updateMany.mockResolvedValue({ count: 1 });
    expect(await saveJobNote("j1", "  Call back ")).toEqual({ ok: true, note: "Call back" });
    expect(savedJob.updateMany).toHaveBeenCalledWith({
      where: { userId: "u1", jobId: "j1" },
      data: { note: "Call back" },
    });
  });

  it("rejects a note that is too long", async () => {
    expect((await saveJobNote("j1", "x".repeat(1001))).ok).toBe(false);
    expect(savedJob.updateMany).not.toHaveBeenCalled();
  });

  it("reports a job that is no longer saved", async () => {
    savedJob.updateMany.mockResolvedValue({ count: 0 });
    expect((await saveJobNote("j1", "Note")).ok).toBe(false);
  });

  it("requires a signed-in user", async () => {
    auth.mockResolvedValue(null);
    expect((await saveJobNote("j1", "Note")).ok).toBe(false);
    expect(savedJob.updateMany).not.toHaveBeenCalled();
  });
});
