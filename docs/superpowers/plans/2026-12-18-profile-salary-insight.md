# Profile Salary Insight Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Thẻ "Mức lương tham khảo" trên dashboard ứng viên cho ngành/cấp bậc suy từ hành vi ứng tuyển/lưu tin, dùng lại salary lib.

**Architecture:** Hàm thuần `inferSalaryTarget` (mode ngành/cấp) + `buildProfileSalaryInsight` (tái dùng `computeSalaryInsights`/`computeSalaryByLevel`) + server component thẻ + wiring dashboard. Không AI, không đổi schema.

**Tech Stack:** Next.js 16, React 19, Prisma 6, TypeScript, vitest, Tailwind.

## Global Constraints

- Tái dùng `lib/salary/insights.ts` (`computeSalaryInsights`, `computeSalaryByLevel`) — KHÔNG sửa.
- Suy mục tiêu từ đơn ứng tuyển (fallback tin đã lưu); mode, tie-break theo thứ tự `JOB_CATEGORIES`/`EXPERIENCE_LEVELS`; thiếu dữ liệu → thẻ ẩn.
- Chỉ nhánh CANDIDATE của `/dashboard`; KHÔNG AI; KHÔNG `db:push`. Test co-located `lib/salary/__tests__/`.
- Category slugs thật: `it, marketing-sales, finance, design, hr, operations, other`. Levels: `INTERN, JUNIOR, MID, SENIOR, LEAD` (MID label "Middle").
- Kết thúc: `npx tsc --noEmit` 0 + `npm test` xanh + `npm run build` OK.

---

### Task 1: `lib/salary/profile-insight.ts` — suy mục tiêu + dựng insight

**Files:**
- Create: `lib/salary/profile-insight.ts`
- Test: `lib/salary/__tests__/profile-insight.test.ts`

**Interfaces:**
- Consumes: `JOB_CATEGORIES`/`JOB_CATEGORY_LABELS`/`normalizeCategory`/`JobCategory` (job-categories); `EXPERIENCE_LEVELS`/`EXPERIENCE_LEVEL_LABELS`/`ExperienceLevel` (job-fields); `computeSalaryInsights`/`computeSalaryByLevel` (./insights).
- Produces: `type TargetSignal`, `type SalaryTarget`, `type ProfileSalaryInsight`; `inferSalaryTarget(signals): SalaryTarget`; `buildProfileSalaryInsight(target, rows): ProfileSalaryInsight | null`.

- [ ] **Step 1: Viết test thất bại `lib/salary/__tests__/profile-insight.test.ts`**

```ts
import { describe, it, expect } from "vitest";
import { inferSalaryTarget, buildProfileSalaryInsight } from "../profile-insight";

const M = 1_000_000;

describe("inferSalaryTarget", () => {
  it("chon mode category + level", () => {
    const r = inferSalaryTarget([
      { category: "it", experienceLevel: "JUNIOR" },
      { category: "it", experienceLevel: "MID" },
      { category: "marketing-sales", experienceLevel: "MID" },
    ]);
    expect(r).toEqual({ category: "it", level: "MID" });
  });
  it("hoa -> theo thu tu hang (it truoc finance; MID truoc SENIOR)", () => {
    const r = inferSalaryTarget([
      { category: "finance", experienceLevel: "SENIOR" },
      { category: "it", experienceLevel: "MID" },
    ]);
    expect(r).toEqual({ category: "it", level: "MID" });
  });
  it("bo gia tri khong hop le", () => {
    const r = inferSalaryTarget([
      { category: "bogus", experienceLevel: "FOO" },
      { category: "design", experienceLevel: null },
    ]);
    expect(r).toEqual({ category: "design", level: null });
  });
  it("rong -> {null,null}", () => {
    expect(inferSalaryTarget([])).toEqual({ category: null, level: null });
  });
});

describe("buildProfileSalaryInsight", () => {
  const rows = [
    { category: "it", experienceLevel: "MID", salaryMin: 10 * M, salaryMax: 20 * M },
    { category: "it", experienceLevel: "MID", salaryMin: 20 * M, salaryMax: 30 * M },
    { category: "it", experienceLevel: "JUNIOR", salaryMin: 8 * M, salaryMax: 12 * M },
    { category: "finance", experienceLevel: "MID", salaryMin: 100 * M, salaryMax: 200 * M },
  ];
  it("category null -> null", () => {
    expect(buildProfileSalaryInsight({ category: null, level: null }, rows)).toBeNull();
  });
  it("ghep median theo nganh + cap, loai nganh khac", () => {
    const r = buildProfileSalaryInsight({ category: "it", level: "MID" }, rows);
    expect(r).not.toBeNull();
    expect(r!.categoryLabel).toBe("Công nghệ thông tin");
    expect(r!.overallMedianMin).toBe(10 * M); // median([10,20,8]) = 10
    expect(r!.overallMedianMax).toBe(20 * M); // median([20,30,12]) = 20
    expect(r!.overallSample).toBe(3);
    expect(r!.levelLabel).toBe("Middle");
    expect(r!.levelMedianMin).toBe(15 * M); // median([10,20]) = 15
    expect(r!.levelMedianMax).toBe(25 * M); // median([20,30]) = 25
    expect(r!.levelSample).toBe(2);
  });
  it("khong co level -> cac truong level null/0", () => {
    const r = buildProfileSalaryInsight({ category: "it", level: null }, rows);
    expect(r!.levelLabel).toBeNull();
    expect(r!.levelSample).toBe(0);
  });
  it("nganh khong co luong -> null", () => {
    const noSal = [{ category: "it", experienceLevel: "MID", salaryMin: null, salaryMax: null }];
    expect(buildProfileSalaryInsight({ category: "it", level: "MID" }, noSal)).toBeNull();
  });
});
```

- [ ] **Step 2: Chạy test để xác nhận fail**

Run: `npm test -- salary/__tests__/profile-insight`
Expected: FAIL (module chưa tồn tại).

- [ ] **Step 3: Tạo `lib/salary/profile-insight.ts`**

```ts
import { JOB_CATEGORIES, normalizeCategory, type JobCategory } from "@/lib/jobs/job-categories";
import { EXPERIENCE_LEVELS, EXPERIENCE_LEVEL_LABELS, type ExperienceLevel } from "@/lib/jobs/job-fields";
import { computeSalaryInsights, computeSalaryByLevel } from "./insights";

export type TargetSignal = { category: string | null; experienceLevel: string | null };
export type SalaryTarget = { category: JobCategory | null; level: ExperienceLevel | null };

export type ProfileSalaryInsight = {
  categoryLabel: string;
  overallMedianMin: number | null;
  overallMedianMax: number | null;
  overallSample: number;
  levelLabel: string | null;
  levelMedianMin: number | null;
  levelMedianMax: number | null;
  levelSample: number;
};

// Mode theo thứ tự `order` để tie-break tất định; không có giá trị -> null.
function modeBy<T extends string>(values: T[], order: readonly T[]): T | null {
  if (values.length === 0) return null;
  const counts = new Map<T, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  let best: T | null = null;
  let bestCount = 0;
  for (const o of order) {
    const c = counts.get(o) ?? 0;
    if (c > bestCount) {
      best = o;
      bestCount = c;
    }
  }
  return best;
}

export function inferSalaryTarget(signals: TargetSignal[]): SalaryTarget {
  const cats: JobCategory[] = [];
  const levels: ExperienceLevel[] = [];
  for (const s of signals) {
    const c = normalizeCategory(s.category);
    if (c) cats.push(c);
    if (s.experienceLevel != null && (EXPERIENCE_LEVELS as readonly string[]).includes(s.experienceLevel)) {
      levels.push(s.experienceLevel as ExperienceLevel);
    }
  }
  return {
    category: modeBy(cats, JOB_CATEGORIES.map((c) => c.slug)),
    level: modeBy(levels, EXPERIENCE_LEVELS),
  };
}

type SalaryRow = {
  category: string | null;
  experienceLevel: string | null;
  salaryMin: number | null;
  salaryMax: number | null;
};

export function buildProfileSalaryInsight(
  target: SalaryTarget,
  rows: SalaryRow[],
): ProfileSalaryInsight | null {
  if (target.category == null) return null;
  const catRows = rows.filter((r) => normalizeCategory(r.category) === target.category);
  const overall = computeSalaryInsights(catRows).find((i) => i.category === target.category);
  if (!overall) return null;

  let levelLabel: string | null = null;
  let levelMedianMin: number | null = null;
  let levelMedianMax: number | null = null;
  let levelSample = 0;
  if (target.level != null) {
    const wantLabel = EXPERIENCE_LEVEL_LABELS[target.level];
    const row = computeSalaryByLevel(catRows).find((r) => r.label === wantLabel);
    if (row) {
      levelLabel = row.label;
      levelMedianMin = row.medianMin;
      levelMedianMax = row.medianMax;
      levelSample = row.sampleSize;
    }
  }

  return {
    categoryLabel: overall.label,
    overallMedianMin: overall.medianMin,
    overallMedianMax: overall.medianMax,
    overallSample: overall.sampleSize,
    levelLabel,
    levelMedianMin,
    levelMedianMax,
    levelSample,
  };
}
```

- [ ] **Step 4: Chạy test**

Run: `npm test -- salary/__tests__/profile-insight`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/salary/profile-insight.ts lib/salary/__tests__/profile-insight.test.ts
git commit -m "feat(salary): inferSalaryTarget + buildProfileSalaryInsight"
```

---

### Task 2: `components/dashboard/ProfileSalaryInsight.tsx` — thẻ

**Files:**
- Create: `components/dashboard/ProfileSalaryInsight.tsx`

**Interfaces:**
- Consumes: `type ProfileSalaryInsight` (Task 1); `formatSalary` (`@/lib/jobs/salary`).
- Produces: default export `ProfileSalaryInsightCard` — props `{ insight: ProfileSalaryInsight | null }`.

- [ ] **Step 1: Tạo `components/dashboard/ProfileSalaryInsight.tsx`**

```tsx
import Link from "next/link";
import { formatSalary } from "@/lib/jobs/salary";
import type { ProfileSalaryInsight } from "@/lib/salary/profile-insight";

export default function ProfileSalaryInsightCard({ insight }: { insight: ProfileSalaryInsight | null }) {
  if (!insight) return null;
  const overall = formatSalary(insight.overallMedianMin, insight.overallMedianMax, false);
  const level =
    insight.levelLabel && insight.levelSample > 0
      ? formatSalary(insight.levelMedianMin, insight.levelMedianMax, false)
      : null;
  return (
    <div className="mb-6 rounded-2xl border border-border bg-card p-4">
      <h2 className="text-sm font-semibold text-foreground">💰 Mức lương tham khảo</h2>
      {overall && (
        <p className="mt-2 text-sm text-foreground">
          Ngành <span className="font-medium">{insight.categoryLabel}</span>: trung vị{" "}
          <span className="font-medium">{overall}</span>{" "}
          <span className="text-muted-foreground">({insight.overallSample} tin)</span>
        </p>
      )}
      {level && insight.levelLabel && (
        <p className="mt-1 text-sm text-muted-foreground">
          Ở cấp {insight.levelLabel}: {level} ({insight.levelSample} tin)
        </p>
      )}
      <Link href="/salaries" className="mt-2 inline-block text-xs text-primary hover:underline">
        Xem bảng lương đầy đủ →
      </Link>
    </div>
  );
}
```

- [ ] **Step 2: Kiểm biên dịch**

Run: `npx tsc --noEmit`
Expected: 0 lỗi (chưa ai import).

- [ ] **Step 3: Commit**

```bash
git add components/dashboard/ProfileSalaryInsight.tsx
git commit -m "feat(dashboard): the ProfileSalaryInsight muc luong tham khao"
```

---

### Task 3: Nối dashboard ứng viên + build

**Files:**
- Modify: `app/dashboard/page.tsx`

**Interfaces:**
- Consumes: `inferSalaryTarget`, `buildProfileSalaryInsight` (Task 1); `ProfileSalaryInsightCard` (Task 2).

- [ ] **Step 1: Thêm import (đầu file)**

```ts
import ProfileSalaryInsightCard from "@/components/dashboard/ProfileSalaryInsight";
import { inferSalaryTarget, buildProfileSalaryInsight } from "@/lib/salary/profile-insight";
```

- [ ] **Step 2: Truy vấn tín hiệu + dữ liệu lương + dựng insight (nhánh CANDIDATE)**

Trong nhánh CANDIDATE (gần các truy vấn ứng viên khác), chèn:
```ts
  const appliedSignals = (
    await prisma.application.findMany({
      where: { candidateId: session.user.id },
      select: { job: { select: { category: true, experienceLevel: true } } },
    })
  ).map((a) => ({ category: a.job.category, experienceLevel: a.job.experienceLevel }));
  const signals =
    appliedSignals.length > 0
      ? appliedSignals
      : (
          await prisma.savedJob.findMany({
            where: { userId: session.user.id },
            select: { job: { select: { category: true, experienceLevel: true } } },
          })
        ).map((s) => ({ category: s.job.category, experienceLevel: s.job.experienceLevel }));
  const salaryTarget = inferSalaryTarget(signals);
  const salaryInsight = salaryTarget.category
    ? buildProfileSalaryInsight(
        salaryTarget,
        await prisma.jobDescription.findMany({
          where: { isPublic: true },
          select: { category: true, experienceLevel: true, salaryMin: true, salaryMax: true },
        }),
      )
    : null;
```

- [ ] **Step 3: Render thẻ (cạnh các thẻ khác, ví dụ sau `<JobMatchFeed .../>`)**

Chèn:
```tsx
        <ProfileSalaryInsightCard insight={salaryInsight} />
```

- [ ] **Step 4: Kiểm biên dịch + test + build**

Run: `npx tsc --noEmit` → 0 lỗi.
Run: `npm test` → toàn bộ xanh (profile-insight test mới xanh).
Run: `npm run build` → thành công (route `/dashboard` build sạch).

- [ ] **Step 5: Smoke thủ công (ghi chú — nếu chạy dev)**

Đăng nhập ứng viên đã ứng tuyển vài tin cùng ngành (có lương): dashboard hiện thẻ "💰 Mức lương tham khảo" với trung vị ngành (+ dòng cấp bậc nếu có). Ứng viên chưa ứng tuyển/lưu gì, hoặc ngành không có dữ liệu lương → thẻ ẩn. NTD: không có thẻ.

- [ ] **Step 6: Commit**

```bash
git add "app/dashboard/page.tsx"
git commit -m "feat(dashboard): hien muc luong tham khao theo ho so ung vien"
```

---

## Self-Review

- **Spec coverage:** §1 `inferSalaryTarget`+`buildProfileSalaryInsight`→Task1; §2 thẻ→Task2; §3 dashboard wiring (tín hiệu applied/saved + salary rows → render)→Task3; §4 test→Task1 (component/wiring verify tsc/build). Đủ.
- **Placeholder scan:** mọi step có code/câu lệnh thật; không TODO.
- **Type consistency:** `TargetSignal`/`SalaryTarget`/`ProfileSalaryInsight`/`inferSalaryTarget`/`buildProfileSalaryInsight` (Task1) dùng đúng ở Task3; `ProfileSalaryInsightCard` props `{ insight: ProfileSalaryInsight | null }` (Task2) khớp Task3 (`insight={salaryInsight}`). `computeSalaryInsights`/`computeSalaryByLevel` chữ ký khớp lib. `formatSalary(min,max,negotiable)` dùng đúng. Category slug `it`→label "Công nghệ thông tin", MID→"Middle" (khớp hằng).
- **Thứ tự:** Task1 → Task2 (dùng type) → Task3 (dùng cả hai). Đúng.
