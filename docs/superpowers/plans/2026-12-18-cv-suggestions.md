# CV Suggestions Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Thẻ "Hoàn thiện CV của bạn" trên dashboard ứng viên: gợi ý cụ thể (link tới trình sửa CV) cho các mục còn thiếu trong CV mặc định.

**Architecture:** Hàm thuần `cvSuggestions` từ dấu hiệu CV + server component thẻ + wiring dashboard. Tách bạch `profileCompleteness`. Không AI, không đổi schema.

**Tech Stack:** Next.js 16, React 19, Prisma 6, TypeScript, vitest, Tailwind.

## Global Constraints

- Tách bạch `profileCompleteness` (KHÔNG sửa `lib/candidates/completeness.ts`); 4b link `/cv/{id}`.
- Nguồn = CV mặc định (`isDefault desc, updatedAt desc`); không có CV → không render.
- Tín hiệu: kỹ năng, kinh nghiệm, học vấn, dự án, tóm tắt; đủ hết → thẻ ẩn.
- Chỉ nhánh CANDIDATE của `/dashboard`; KHÔNG AI; KHÔNG `db:push`. Test co-located `lib/candidates/__tests__/`.
- Kết thúc: `npx tsc --noEmit` 0 + `npm test` xanh + `npm run build` OK.

---

### Task 1: `lib/candidates/cv-suggestions.ts` — gợi ý từ dấu hiệu CV

**Files:**
- Create: `lib/candidates/cv-suggestions.ts`
- Test: `lib/candidates/__tests__/cv-suggestions.test.ts`

**Interfaces:**
- Produces: `type CvSignals = { cvId: string; hasSkills: boolean; hasExperience: boolean; hasEducation: boolean; hasProjects: boolean; hasSummary: boolean }`; `type CvSuggestion = { key: string; label: string; href: string }`; `cvSuggestions(s: CvSignals): CvSuggestion[]`.

- [ ] **Step 1: Viết test thất bại `lib/candidates/__tests__/cv-suggestions.test.ts`**

```ts
import { describe, it, expect } from "vitest";
import { cvSuggestions, type CvSignals } from "../cv-suggestions";

const full: CvSignals = {
  cvId: "cv1",
  hasSkills: true,
  hasExperience: true,
  hasEducation: true,
  hasProjects: true,
  hasSummary: true,
};

describe("cvSuggestions", () => {
  it("du het -> []", () => {
    expect(cvSuggestions(full)).toEqual([]);
  });
  it("thieu het -> 5 goi y dung thu tu + href /cv/{id}", () => {
    const r = cvSuggestions({ ...full, cvId: "cvX", hasSkills: false, hasExperience: false, hasEducation: false, hasProjects: false, hasSummary: false });
    expect(r.map((x) => x.key)).toEqual(["skills", "experience", "education", "projects", "summary"]);
    expect(r.every((x) => x.href === "/cv/cvX")).toBe(true);
    expect(r[0].label).toBe("Thêm kỹ năng vào CV");
  });
  it("to hop: chi thieu skills + summary", () => {
    const r = cvSuggestions({ ...full, hasSkills: false, hasSummary: false });
    expect(r.map((x) => x.key)).toEqual(["skills", "summary"]);
  });
  it("href dung cvId truyen vao", () => {
    const r = cvSuggestions({ ...full, cvId: "abc", hasProjects: false });
    expect(r).toEqual([{ key: "projects", label: "Thêm dự án", href: "/cv/abc" }]);
  });
});
```

- [ ] **Step 2: Chạy test để xác nhận fail**

Run: `npm test -- candidates/__tests__/cv-suggestions`
Expected: FAIL (module chưa tồn tại).

- [ ] **Step 3: Tạo `lib/candidates/cv-suggestions.ts`**

```ts
export type CvSignals = {
  cvId: string;
  hasSkills: boolean;
  hasExperience: boolean;
  hasEducation: boolean;
  hasProjects: boolean;
  hasSummary: boolean;
};

export type CvSuggestion = { key: string; label: string; href: string };

// Gợi ý hoàn thiện nội dung CV mặc định từ các dấu hiệu thiếu. Tất định, thứ tự cố định.
export function cvSuggestions(s: CvSignals): CvSuggestion[] {
  const href = `/cv/${s.cvId}`;
  const out: CvSuggestion[] = [];
  if (!s.hasSkills) out.push({ key: "skills", label: "Thêm kỹ năng vào CV", href });
  if (!s.hasExperience) out.push({ key: "experience", label: "Thêm kinh nghiệm làm việc", href });
  if (!s.hasEducation) out.push({ key: "education", label: "Thêm học vấn", href });
  if (!s.hasProjects) out.push({ key: "projects", label: "Thêm dự án", href });
  if (!s.hasSummary) out.push({ key: "summary", label: "Viết tóm tắt bản thân", href });
  return out;
}
```

- [ ] **Step 4: Chạy test**

Run: `npm test -- candidates/__tests__/cv-suggestions`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/candidates/cv-suggestions.ts lib/candidates/__tests__/cv-suggestions.test.ts
git commit -m "feat(candidates): cvSuggestions goi y hoan thien CV"
```

---

### Task 2: `components/dashboard/CvSuggestions.tsx` — thẻ gợi ý

**Files:**
- Create: `components/dashboard/CvSuggestions.tsx`

**Interfaces:**
- Consumes: `type CvSuggestion` (Task 1).
- Produces: default export `CvSuggestions` (server component) — props `{ suggestions: CvSuggestion[] }`.

- [ ] **Step 1: Tạo `components/dashboard/CvSuggestions.tsx`**

```tsx
import Link from "next/link";
import type { CvSuggestion } from "@/lib/candidates/cv-suggestions";

export default function CvSuggestions({ suggestions }: { suggestions: CvSuggestion[] }) {
  if (suggestions.length === 0) return null;
  return (
    <div className="mb-6 rounded-2xl border border-border bg-card p-4">
      <h2 className="text-sm font-semibold text-foreground">✍️ Hoàn thiện CV của bạn</h2>
      <ul className="mt-3 flex flex-col gap-2">
        {suggestions.map((s) => (
          <li key={s.key}>
            <Link
              href={s.href}
              className="flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm text-foreground hover:bg-muted"
            >
              <span className="text-muted-foreground">→</span>
              {s.label}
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
git add components/dashboard/CvSuggestions.tsx
git commit -m "feat(dashboard): the CvSuggestions goi y hoan thien CV"
```

---

### Task 3: Nối dashboard ứng viên + build

**Files:**
- Modify: `app/dashboard/page.tsx`

**Interfaces:**
- Consumes: `cvSuggestions`, `type CvSignals` (Task 1); `CvSuggestions` (Task 2).

- [ ] **Step 1: Thêm import (đầu file, cạnh các import dashboard)**

```ts
import CvSuggestions from "@/components/dashboard/CvSuggestions";
import { cvSuggestions } from "@/lib/candidates/cv-suggestions";
```

- [ ] **Step 2: Truy vấn CV mặc định + dựng gợi ý trong nhánh CANDIDATE**

Trong nhánh CANDIDATE (gần các truy vấn ứng viên hiện có, ví dụ sau khối `recentJobs`/`matchedJobs` của 4a), chèn:
```ts
  const cvDetail = await prisma.cV.findFirst({
    where: { userId: session.user.id },
    orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }],
    select: {
      id: true,
      _count: { select: { skills: true, experiences: true, educations: true, projects: true } },
      profile: { select: { summary: true } },
    },
  });
  const cvSuggestionList = cvDetail
    ? cvSuggestions({
        cvId: cvDetail.id,
        hasSkills: cvDetail._count.skills > 0,
        hasExperience: cvDetail._count.experiences > 0,
        hasEducation: cvDetail._count.educations > 0,
        hasProjects: cvDetail._count.projects > 0,
        hasSummary: (cvDetail.profile?.summary ?? "").trim() !== "",
      })
    : [];
```

- [ ] **Step 3: Render thẻ (sau khối `{completeness.percent < 100 && (...)}`, trước `<JobMatchFeed .../>`)**

Chèn:
```tsx
        <CvSuggestions suggestions={cvSuggestionList} />
```

- [ ] **Step 4: Kiểm biên dịch + test + build**

Run: `npx tsc --noEmit` → 0 lỗi.
Run: `npm test` → toàn bộ xanh (cv-suggestions test mới xanh).
Run: `npm run build` → thành công (route `/dashboard` build sạch).

- [ ] **Step 5: Smoke thủ công (ghi chú — nếu chạy dev)**

Đăng nhập ứng viên có CV mặc định thiếu vài mục (vd chưa có dự án, chưa tóm tắt): dashboard hiện thẻ "✍️ Hoàn thiện CV của bạn" liệt kê đúng mục thiếu, bấm vào → tới `/cv/{id}`. CV đầy đủ 5 mục / không có CV → thẻ ẩn. NTD: không có thẻ.

- [ ] **Step 6: Commit**

```bash
git add "app/dashboard/page.tsx"
git commit -m "feat(dashboard): hien goi y hoan thien CV cho ung vien"
```

---

## Self-Review

- **Spec coverage:** §1 `cvSuggestions`→Task1; §2 `CvSuggestions`→Task2; §3 dashboard wiring (CV mặc định + _count + summary → signals → render)→Task3; §4 test→Task1 (component/wiring verify tsc/build). Đủ.
- **Placeholder scan:** mọi step có code/câu lệnh thật; không TODO.
- **Type consistency:** `CvSignals`/`CvSuggestion`/`cvSuggestions` (Task1) dùng đúng ở Task3; `CvSuggestions` props `{ suggestions: CvSuggestion[] }` (Task2) khớp Task3 (`suggestions={cvSuggestionList}`). `_count` dùng tên quan hệ CV `skills/experiences/educations/projects` (khớp schema). `profile.summary` nullable → `?? ""`.
- **Thứ tự:** Task1 → Task2 (dùng CvSuggestion) → Task3 (dùng cả hai). Đúng.
