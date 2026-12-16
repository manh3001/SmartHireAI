# Recruiter Skill Match Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Cho NTD thấy % khớp kỹ năng của từng ứng viên (badge trên bảng kanban + breakdown ở chi tiết đơn), tái dùng engine tất định của #2.

**Architecture:** Thêm helper thuần trích kỹ năng từ `Application.cvSnapshot`, tổng quát hoá `SkillMatchCard` để cả ứng viên lẫn NTD dùng chung, rồi tính `computeSkillMatch(snapshotSkills, jobSkills)` on-the-fly khi render trang ứng viên. Không AI, không đổi schema.

**Tech Stack:** Next.js 16, React 19, Prisma 6, TypeScript, vitest, Tailwind, lucide-react.

## Global Constraints

- KHÔNG sửa `lib/skills/match.ts` / `lib/skills/taxonomy.ts` (tái dùng `computeSkillMatch`, `parseSkillList`, type `SkillMatch`).
- Nguồn kỹ năng ứng viên = `Application.cvSnapshot` (JSON `CvInput`), KHÔNG dùng CV sống.
- KHÔNG AI; KHÔNG đổi Prisma schema (không `db:push`).
- Test co-located `lib/skills/__tests__/*.test.ts` (vitest), KHÔNG test chạm DB.
- Tổng quát hoá `SkillMatchCard` PHẢI giữ nguyên hành vi trang ứng viên #2: CV trống kỹ năng → nhắc "Cập nhật CV →"; có kỹ năng → chip; tin trống skills → ẩn.
- Trang ứng viên/chi tiết đơn là RECRUITER-only (giữ nguyên guard hiện có).
- Kết thúc: `npx tsc --noEmit` 0 + `npm test` xanh + `npm run build` OK.

---

### Task 1: `lib/skills/snapshot.ts` — trích kỹ năng từ cvSnapshot

**Files:**
- Create: `lib/skills/snapshot.ts`
- Test: `lib/skills/__tests__/snapshot.test.ts`

**Interfaces:**
- Produces: `skillNamesFromSnapshot(snapshot: unknown): string[]` — trả danh sách `name` kỹ năng (đã trim, bỏ rỗng) từ JSON cvSnapshot; mọi shape lỗi/thiếu → `[]`.

- [ ] **Step 1: Viết test thất bại `lib/skills/__tests__/snapshot.test.ts`**

```ts
import { describe, it, expect } from "vitest";
import { skillNamesFromSnapshot } from "../snapshot";

describe("skillNamesFromSnapshot", () => {
  it("snapshot dung shape -> danh sach name", () => {
    const snap = { skills: [{ name: "React", level: "" }, { name: "Node.js", level: "mid" }] };
    expect(skillNamesFromSnapshot(snap)).toEqual(["React", "Node.js"]);
  });
  it("name rong/khoang trang -> bo; co trim", () => {
    const snap = { skills: [{ name: "  Go  " }, { name: "" }, { name: "   " }] };
    expect(skillNamesFromSnapshot(snap)).toEqual(["Go"]);
  });
  it("thieu skills -> []", () => {
    expect(skillNamesFromSnapshot({ profile: {} })).toEqual([]);
  });
  it("skills khong phai mang -> []", () => {
    expect(skillNamesFromSnapshot({ skills: "React,Node" })).toEqual([]);
  });
  it("phan tu khong co name string -> bo", () => {
    const snap = { skills: [{ level: "x" }, { name: 5 }, null, "React", { name: "Vue.js" }] };
    expect(skillNamesFromSnapshot(snap)).toEqual(["Vue.js"]);
  });
  it("null / chuoi / khong object -> []", () => {
    expect(skillNamesFromSnapshot(null)).toEqual([]);
    expect(skillNamesFromSnapshot("x")).toEqual([]);
    expect(skillNamesFromSnapshot(42)).toEqual([]);
  });
});
```

- [ ] **Step 2: Chạy test để xác nhận fail**

Run: `npm test -- skills/__tests__/snapshot`
Expected: FAIL (module chưa tồn tại).

- [ ] **Step 3: Tạo `lib/skills/snapshot.ts`**

```ts
// Trích tên kỹ năng từ JSON cvSnapshot (CvInput.skills: {name, level}[]) một cách an toàn.
// Mọi shape lỗi/thiếu -> [] (cvSnapshot là Json tự do, đơn cũ có thể khác shape).
export function skillNamesFromSnapshot(snapshot: unknown): string[] {
  if (!snapshot || typeof snapshot !== "object") return [];
  const skills = (snapshot as { skills?: unknown }).skills;
  if (!Array.isArray(skills)) return [];
  const out: string[] = [];
  for (const s of skills) {
    if (s && typeof s === "object" && typeof (s as { name?: unknown }).name === "string") {
      const name = (s as { name: string }).name.trim();
      if (name) out.push(name);
    }
  }
  return out;
}
```

- [ ] **Step 4: Chạy test**

Run: `npm test -- skills/__tests__/snapshot`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/skills/snapshot.ts lib/skills/__tests__/snapshot.test.ts
git commit -m "feat(skills): skillNamesFromSnapshot trich ky nang tu cvSnapshot"
```

---

### Task 2: Tổng quát hoá `SkillMatchCard` + cập nhật caller ứng viên

**Files:**
- Modify: `components/jobs/SkillMatch.tsx`
- Modify: `app/jobs/[id]/page.tsx`

**Interfaces:**
- Consumes: `type SkillMatch` (lib/skills/match).
- Produces: `SkillMatchCard` props `{ match: SkillMatch; subjectLabel?: string; emptyPrompt?: ReactNode }` (bỏ `hasCandidateSkills`/`editHref`).

Hai file đổi cùng nhau (đổi API component ⇒ caller phải đổi theo để tsc xanh).

- [ ] **Step 1: Viết lại `components/jobs/SkillMatch.tsx`**

```tsx
import type { ReactNode } from "react";
import { Check } from "lucide-react";
import type { SkillMatch } from "@/lib/skills/match";

export default function SkillMatchCard({
  match,
  subjectLabel = "Bạn",
  emptyPrompt,
}: {
  match: SkillMatch;
  subjectLabel?: string;
  emptyPrompt?: ReactNode;
}) {
  if (match.total === 0) return null;

  if (emptyPrompt != null) {
    return (
      <div className="mt-6 rounded-2xl border border-border bg-card p-4 text-sm">
        <h2 className="font-semibold text-foreground">Độ khớp kỹ năng</h2>
        {emptyPrompt}
      </div>
    );
  }

  return (
    <div className="mt-6 rounded-2xl border border-border bg-card p-4">
      <h2 className="text-sm font-semibold text-foreground">Độ khớp kỹ năng</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {subjectLabel} đáp ứng{" "}
        <strong className="text-foreground">
          {match.matched.length}/{match.total}
        </strong>{" "}
        kỹ năng ({match.percent}%)
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {match.matched.map((s) => (
          <span
            key={`m-${s}`}
            className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
          >
            <Check className="h-3 w-3" aria-hidden />
            {s}
          </span>
        ))}
        {match.missing.map((s) => (
          <span
            key={`x-${s}`}
            className="inline-flex items-center rounded-full border border-border px-3 py-1 text-xs text-muted-foreground"
          >
            {s}
          </span>
        ))}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Cập nhật caller trong `app/jobs/[id]/page.tsx`**

Tìm khối `<SkillMatchCard ... />` (quanh dòng 154-158, đang truyền `hasCandidateSkills`/`editHref`) và thay bằng:
```tsx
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
```
(`Link` đã được import sẵn ở đầu `page.tsx`; `sourceCv`/`candidateSkillNames`/`skillMatch` đã có sẵn trong file. Không đổi gì khác.)

- [ ] **Step 3: Kiểm biên dịch**

Run: `npx tsc --noEmit`
Expected: 0 lỗi (component + caller khớp API mới; không file nào khác dùng `SkillMatchCard`).

- [ ] **Step 4: Commit**

```bash
git add components/jobs/SkillMatch.tsx app/jobs/[id]/page.tsx
git commit -m "refactor(skills): SkillMatchCard dung chung (subjectLabel + emptyPrompt)"
```

---

### Task 3: Breakdown khớp/thiếu ở trang chi tiết đơn (NTD)

**Files:**
- Modify: `app/jobs/[id]/applicants/[appId]/page.tsx`

**Interfaces:**
- Consumes: `SkillMatchCard` (Task 2); `computeSkillMatch`/`parseSkillList` (match.ts); `skillNamesFromSnapshot` (Task 1).

- [ ] **Step 1: Thêm import (đầu file)**

```ts
import SkillMatchCard from "@/components/jobs/SkillMatch";
import { computeSkillMatch, parseSkillList } from "@/lib/skills/match";
import { skillNamesFromSnapshot } from "@/lib/skills/snapshot";
```

- [ ] **Step 2: Thêm `job.skills` vào select của truy vấn `app`**

Trong `prisma.application.findFirst({ ... select: { ... } })`, thêm vào object `select`:
```ts
      job: { select: { skills: true } },
```

- [ ] **Step 3: Tính match (sau dòng `const cv = app.cvSnapshot as unknown as CvInput;`)**

```ts
  const skillMatch = computeSkillMatch(
    skillNamesFromSnapshot(app.cvSnapshot),
    parseSkillList(app.job.skills ?? ""),
  );
```

- [ ] **Step 4: Render card (ngay sau khối `{app.evaluation && ( ... )}`)**

Chèn:
```tsx
        <SkillMatchCard match={skillMatch} subjectLabel="Ứng viên" />
```

- [ ] **Step 5: Kiểm biên dịch**

Run: `npx tsc --noEmit`
Expected: 0 lỗi. (Card tự ẩn khi `skillMatch.total === 0`.)

- [ ] **Step 6: Commit**

```bash
git add "app/jobs/[id]/applicants/[appId]/page.tsx"
git commit -m "feat(skills): breakdown khop ky nang o trang chi tiet don (NTD)"
```

---

### Task 4: Badge % khớp trên bảng kanban ứng viên

**Files:**
- Modify: `app/jobs/[id]/applicants/page.tsx`
- Modify: `app/jobs/[id]/applicants/ApplicantsBoard.tsx`

**Interfaces:**
- Consumes: `computeSkillMatch`/`parseSkillList` (match.ts); `skillNamesFromSnapshot` (Task 1).
- Produces: `ApplicantCard` thêm `skillPercent: number | null`.

- [ ] **Step 1: Thêm `skillPercent` vào type `ApplicantCard` (`ApplicantsBoard.tsx`)**

Trong `export type ApplicantCard = { ... }`, thêm:
```ts
  skillPercent: number | null;
```

- [ ] **Step 2: Render badge trong thẻ (`ApplicantsBoard.tsx`)**

Ngay sau khối `{c.score !== null && (<div className="mt-1"><ScoreBadge .../></div>)}`, thêm:
```tsx
                    {c.skillPercent !== null && (
                      <div className="mt-1 text-xs text-muted-foreground">
                        🧩 Khớp kỹ năng {c.skillPercent}%
                      </div>
                    )}
```

- [ ] **Step 3: Tính `skillPercent` trong `applicants/page.tsx`**

Thêm import đầu file:
```ts
import { computeSkillMatch, parseSkillList } from "@/lib/skills/match";
import { skillNamesFromSnapshot } from "@/lib/skills/snapshot";
```
Thêm `skills: true` vào `select` của truy vấn `job` (`prisma.jobDescription.findFirst`):
```ts
    select: { id: true, title: true, company: true, skills: true },
```
Thêm `cvSnapshot: true` vào `select` của `rows` (`prisma.application.findMany`):
```ts
      cvSnapshot: true,
```
Thay khối `const initial: ApplicantCard[] = rows.map(...)` bằng:
```ts
  const initial: ApplicantCard[] = rows.map((r) => {
    const m = computeSkillMatch(
      skillNamesFromSnapshot(r.cvSnapshot),
      parseSkillList(job.skills ?? ""),
    );
    return {
      id: r.id,
      status: r.status as ApplicationStatus,
      candidateName: r.candidate.name,
      score: r.evaluation?.overallScore ?? null,
      coverLetter: r.coverLetter,
      skillPercent: m.total > 0 ? m.percent : null,
    };
  });
```

- [ ] **Step 4: Kiểm biên dịch + test + build**

Run: `npx tsc --noEmit` → 0 lỗi.
Run: `npm test` → toàn bộ xanh (snapshot test mới xanh).
Run: `npm run build` → thành công (route `/jobs/[id]/applicants` + `[appId]` build sạch).

- [ ] **Step 5: Smoke thủ công (ghi chú — nếu chạy dev)**

Đăng nhập RECRUITER, mở `/jobs/[id]/applicants` của tin có `skills`: mỗi thẻ ứng viên hiện "🧩 Khớp kỹ năng NN%". Mở chi tiết một đơn: thấy card "Độ khớp kỹ năng" với "Ứng viên đáp ứng X/Y…" + chip khớp/thiếu. Tin không khai skills: không badge, card ẩn.

- [ ] **Step 6: Commit**

```bash
git add "app/jobs/[id]/applicants/page.tsx" "app/jobs/[id]/applicants/ApplicantsBoard.tsx"
git commit -m "feat(skills): badge % khop ky nang tren bang ung vien (NTD)"
```

---

## Self-Review

- **Spec coverage:** §1 helper→Task1; §2 generalize component + caller ứng viên→Task2; §3 board badge→Task4; §4 chi tiết đơn→Task3; §5 test→Task1 (engine đã có test, component verify tsc). Tất cả mục spec có task.
- **Placeholder scan:** mọi step có code/câu lệnh thật; không TODO/placeholder.
- **Type consistency:** `skillNamesFromSnapshot` (Task1) dùng ở Task3/Task4; `SkillMatchCard {match, subjectLabel?, emptyPrompt?}` (Task2) gọi đúng ở Task2 caller (ứng viên) + Task3 (NTD, subjectLabel="Ứng viên"); `ApplicantCard.skillPercent` (Task4 Step1) khớp mapping (Task4 Step3) và render (Task4 Step2). Engine types (`SkillMatch`, `computeSkillMatch`, `parseSkillList`) không đổi.
- **Thứ tự:** Task2 (đổi API component) trước Task3 (dùng API mới) — đúng. Task1 trước Task3/4 — đúng.
