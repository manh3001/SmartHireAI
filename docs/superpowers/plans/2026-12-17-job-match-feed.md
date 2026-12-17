# Job Match Feed Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Thẻ "Việc khớp cao cho bạn" trên dashboard ứng viên: top tin mới sắp theo % khớp kỹ năng với CV mặc định (tái dùng engine #2), loại tin đã ứng tuyển.

**Architecture:** Hàm thuần `rankJobMatches` (dùng `computeSkillMatch`/`parseSkillList`) + server component thẻ + wiring dashboard. Không AI, không đổi schema, tính on-the-fly.

**Tech Stack:** Next.js 16, React 19, Prisma 6, TypeScript, vitest, Tailwind.

## Global Constraints

- Tái dùng `computeSkillMatch`/`parseSkillList` (`lib/skills/match.ts`) — KHÔNG sửa engine/schema.
- Nguồn kỹ năng ứng viên = CV mặc định (`isDefault desc, updatedAt desc` → `skills.name`).
- Chọn: top **5** tin, **% khớp ≥ 40**, sắp `percent` giảm (hoà → `createdAt` mới hơn), loại tin đã ứng tuyển; rỗng → thẻ ẩn.
- Chỉ nhánh CANDIDATE của `/dashboard`; KHÔNG AI; KHÔNG `db:push`. Test co-located `lib/jobs/__tests__/`.
- Kết thúc: `npx tsc --noEmit` 0 + `npm test` xanh + `npm run build` OK.

---

### Task 1: `lib/jobs/match-feed.ts` — xếp hạng tin theo độ khớp

**Files:**
- Create: `lib/jobs/match-feed.ts`
- Test: `lib/jobs/__tests__/match-feed.test.ts`

**Interfaces:**
- Consumes: `computeSkillMatch`, `parseSkillList` (`@/lib/skills/match`).
- Produces: `type MatchFeedJob`, `type RankedJob`, `rankJobMatches(candidateSkillNames: string[], jobs: MatchFeedJob[], opts: { minPercent: number; limit: number; excludeJobIds: string[] }): RankedJob[]`.

- [ ] **Step 1: Viết test thất bại `lib/jobs/__tests__/match-feed.test.ts`**

```ts
import { describe, it, expect } from "vitest";
import { rankJobMatches, type MatchFeedJob } from "../match-feed";

const cand = ["React", "Node.js", "TypeScript"];
function job(id: string, skills: string, createdAt: string): MatchFeedJob {
  return { id, title: `Job ${id}`, company: `Co ${id}`, skills, createdAt };
}

describe("rankJobMatches", () => {
  const jobs = [
    job("A", "React, Node.js, TypeScript, Docker", "2026-01-03"), // 3/4 = 75
    job("B", "React, Vue", "2026-01-02"), // 1/2 = 50
    job("C", "Go, Rust", "2026-01-01"), // 0/2 = 0
  ];
  it("sap theo % giam, loc total=0 va duoi nguong", () => {
    const r = rankJobMatches(cand, jobs, { minPercent: 40, limit: 5, excludeJobIds: [] });
    expect(r.map((x) => x.id)).toEqual(["A", "B"]);
    expect(r[0].percent).toBe(75);
    expect(r[1].percent).toBe(50);
  });
  it("nguong cao loai bot", () => {
    const r = rankJobMatches(cand, jobs, { minPercent: 60, limit: 5, excludeJobIds: [] });
    expect(r.map((x) => x.id)).toEqual(["A"]);
  });
  it("loai excludeJobIds", () => {
    const r = rankJobMatches(cand, jobs, { minPercent: 40, limit: 5, excludeJobIds: ["A"] });
    expect(r.map((x) => x.id)).toEqual(["B"]);
  });
  it("ton trong limit", () => {
    const r = rankJobMatches(cand, jobs, { minPercent: 40, limit: 1, excludeJobIds: [] });
    expect(r.map((x) => x.id)).toEqual(["A"]);
  });
  it("tie-break: cung % -> createdAt moi hon truoc", () => {
    const tie = [
      job("OLD", "React, Node.js", "2026-01-01"), // 2/2 = 100
      job("NEW", "React, Node.js", "2026-01-05"), // 2/2 = 100
    ];
    const r = rankJobMatches(cand, tie, { minPercent: 40, limit: 5, excludeJobIds: [] });
    expect(r.map((x) => x.id)).toEqual(["NEW", "OLD"]);
  });
  it("ung vien khong ky nang -> []", () => {
    expect(rankJobMatches([], jobs, { minPercent: 40, limit: 5, excludeJobIds: [] })).toEqual([]);
  });
});
```

- [ ] **Step 2: Chạy test để xác nhận fail**

Run: `npm test -- jobs/__tests__/match-feed`
Expected: FAIL (module chưa tồn tại).

- [ ] **Step 3: Tạo `lib/jobs/match-feed.ts`**

```ts
import { computeSkillMatch, parseSkillList } from "@/lib/skills/match";

export type MatchFeedJob = {
  id: string;
  title: string;
  company: string;
  skills: string;
  createdAt: Date | string;
};

export type RankedJob = { id: string; title: string; company: string; percent: number };

// Xếp hạng tin theo % khớp kỹ năng (tất định). Loại tin không khớp gì, dưới ngưỡng, hoặc bị loại trừ.
export function rankJobMatches(
  candidateSkillNames: string[],
  jobs: MatchFeedJob[],
  opts: { minPercent: number; limit: number; excludeJobIds: string[] },
): RankedJob[] {
  const exclude = new Set(opts.excludeJobIds);
  const scored = jobs
    .filter((j) => !exclude.has(j.id))
    .map((j) => ({ job: j, m: computeSkillMatch(candidateSkillNames, parseSkillList(j.skills)) }))
    .filter((x) => x.m.total > 0 && x.m.percent >= opts.minPercent);

  scored.sort((a, b) => {
    if (b.m.percent !== a.m.percent) return b.m.percent - a.m.percent;
    return new Date(b.job.createdAt).getTime() - new Date(a.job.createdAt).getTime();
  });

  return scored.slice(0, opts.limit).map((x) => ({
    id: x.job.id,
    title: x.job.title,
    company: x.job.company,
    percent: x.m.percent,
  }));
}
```

- [ ] **Step 4: Chạy test**

Run: `npm test -- jobs/__tests__/match-feed`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/jobs/match-feed.ts lib/jobs/__tests__/match-feed.test.ts
git commit -m "feat(jobs): rankJobMatches xep hang tin theo do khop"
```

---

### Task 2: `components/dashboard/JobMatchFeed.tsx` — thẻ gợi ý

**Files:**
- Create: `components/dashboard/JobMatchFeed.tsx`

**Interfaces:**
- Consumes: `type RankedJob` (Task 1).
- Produces: default export `JobMatchFeed` (server component) — props `{ jobs: RankedJob[] }`.

- [ ] **Step 1: Tạo `components/dashboard/JobMatchFeed.tsx`**

```tsx
import Link from "next/link";
import type { RankedJob } from "@/lib/jobs/match-feed";

export default function JobMatchFeed({ jobs }: { jobs: RankedJob[] }) {
  if (jobs.length === 0) return null;
  return (
    <div className="mb-6 rounded-2xl border border-border bg-card p-4">
      <h2 className="text-sm font-semibold text-foreground">💡 Việc khớp cao cho bạn</h2>
      <ul className="mt-3 flex flex-col gap-2">
        {jobs.map((j) => (
          <li key={j.id}>
            <Link
              href={`/jobs/${j.id}`}
              className="flex items-center justify-between gap-2 rounded-lg border border-border px-3 py-2 text-sm hover:bg-muted"
            >
              <span className="min-w-0">
                <span className="block truncate font-medium text-foreground">
                  {j.title || "(chưa có tiêu đề)"}
                </span>
                <span className="block truncate text-xs text-muted-foreground">{j.company || "—"}</span>
              </span>
              <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                {j.percent}% khớp
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
```

- [ ] **Step 2: Kiểm biên dịch**

Run: `npx tsc --noEmit`
Expected: 0 lỗi (chưa ai import).

- [ ] **Step 3: Commit**

```bash
git add components/dashboard/JobMatchFeed.tsx
git commit -m "feat(dashboard): the JobMatchFeed goi y viec khop cao"
```

---

### Task 3: Nối dashboard ứng viên + build

**Files:**
- Modify: `app/dashboard/page.tsx`

**Interfaces:**
- Consumes: `rankJobMatches` (Task 1); `JobMatchFeed` (Task 2).

- [ ] **Step 1: Thêm import (đầu file, cạnh các import dashboard)**

```ts
import JobMatchFeed from "@/components/dashboard/JobMatchFeed";
import { rankJobMatches } from "@/lib/jobs/match-feed";
```

- [ ] **Step 2: Thêm truy vấn + xếp hạng trong nhánh CANDIDATE**

Sau dòng `const appCount = await prisma.application.count({ where: { candidateId: session.user.id } });` (quanh dòng 137), chèn:
```ts
  const sourceCv = await prisma.cV.findFirst({
    where: { userId: session.user.id },
    orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }],
    select: { skills: { select: { name: true } } },
  });
  const skillNames = sourceCv?.skills.map((s) => s.name) ?? [];
  const appliedIds = (
    await prisma.application.findMany({
      where: { candidateId: session.user.id },
      select: { jobId: true },
    })
  ).map((a) => a.jobId);
  const recentJobs = await prisma.jobDescription.findMany({
    where: { isPublic: true, NOT: { skills: "" } },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: { id: true, title: true, company: true, skills: true, createdAt: true },
  });
  const matchedJobs = rankJobMatches(skillNames, recentJobs, {
    minPercent: 40,
    limit: 5,
    excludeJobIds: appliedIds,
  });
```

- [ ] **Step 3: Render thẻ (sau khối `{completeness.percent < 100 && (...)}`, trước `<CandidateStats .../>`)**

Chèn:
```tsx
        <JobMatchFeed jobs={matchedJobs} />
```

- [ ] **Step 4: Kiểm biên dịch + test + build**

Run: `npx tsc --noEmit` → 0 lỗi.
Run: `npm test` → toàn bộ xanh (match-feed test mới xanh).
Run: `npm run build` → thành công (route `/dashboard` build sạch).

- [ ] **Step 5: Smoke thủ công (ghi chú — nếu chạy dev)**

Đăng nhập ứng viên có CV mặc định khai kỹ năng, có tin công khai trùng kỹ năng ≥40%: dashboard hiện thẻ "💡 Việc khớp cao cho bạn" với tối đa 5 tin, badge "NN% khớp", sắp giảm; tin đã ứng tuyển không xuất hiện. CV chưa khai kỹ năng / không tin nào ≥40% → thẻ ẩn. NTD: không có thẻ (nhánh khác).

- [ ] **Step 6: Commit**

```bash
git add "app/dashboard/page.tsx"
git commit -m "feat(dashboard): hien viec khop cao cho ung vien"
```

---

## Self-Review

- **Spec coverage:** §1 `rankJobMatches`→Task1; §2 `JobMatchFeed`→Task2; §3 dashboard wiring (CV mặc định, applied, 50 tin mới, rank top5 ≥40%)→Task3; §4 test→Task1 (component/wiring verify tsc/build). Đủ.
- **Placeholder scan:** mọi step có code/câu lệnh thật; không TODO.
- **Type consistency:** `MatchFeedJob`/`RankedJob`/`rankJobMatches(skillNames, jobs, {minPercent,limit,excludeJobIds})` (Task1) dùng đúng ở Task3; `JobMatchFeed` props `{ jobs: RankedJob[] }` (Task2) khớp Task3 (`jobs={matchedJobs}`). Engine types không đổi.
- **Thứ tự:** Task1 → Task2 (dùng RankedJob) → Task3 (dùng cả hai). Đúng.
