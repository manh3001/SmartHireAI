# Skill Gap → Learning Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Hiện khối "Kỹ năng nên bổ sung" dưới widget độ khớp trên `/jobs/[id]`: mỗi kỹ năng thiếu kèm link học (curated hoặc fallback tìm kiếm), tất định, không AI.

**Architecture:** Hàm thuần `learningResourcesFor` tra `LEARNING_RESOURCES` (curated theo canonical key của taxonomy) hoặc dựng link tìm kiếm fallback; server component `SkillGap` render từ `skillMatch.missing`; page wiring candidate-only. Không AI, không đổi schema.

**Tech Stack:** Next.js 16, React 19, TypeScript, vitest, Tailwind.

## Global Constraints

- Nguồn tài nguyên = curated map + fallback URL tìm kiếm tất định; KHÔNG AI; KHÔNG link bịa (fallback là Google/YouTube search hợp lệ).
- Key của `LEARNING_RESOURCES` = `canonicalizeSkill(...).key` (khớp taxonomy #2); tái dùng `canonicalizeSkill`.
- Chỉ hiện khi `skillMatch.missing.length > 0` VÀ `candidateSkillNames.length > 0` (candidate-only); KHÔNG đụng engine/`SkillMatchCard`/`CvPicker`/chiều NTD.
- KHÔNG đổi Prisma schema (không `db:push`). Test co-located `lib/skills/__tests__/*.test.ts` (vitest), KHÔNG test chạm DB.
- Kết thúc: `npx tsc --noEmit` 0 + `npm test` xanh + `npm run build` OK.

---

### Task 1: `lib/skills/learning.ts` — tài nguyên học

**Files:**
- Create: `lib/skills/learning.ts`
- Test: `lib/skills/__tests__/learning.test.ts`

**Interfaces:**
- Consumes: `canonicalizeSkill` (`lib/skills/taxonomy.ts`).
- Produces: `type LearningResource = { label: string; url: string }`; `LEARNING_RESOURCES: Record<string, LearningResource[]>`; `learningResourcesFor(skillLabel: string): LearningResource[]` (luôn ≥1 phần tử).

- [ ] **Step 1: Viết test thất bại `lib/skills/__tests__/learning.test.ts`**

```ts
import { describe, it, expect } from "vitest";
import { learningResourcesFor } from "../learning";

describe("learningResourcesFor", () => {
  it("ky nang curated -> tra list curated (>=1 link)", () => {
    const r = learningResourcesFor("React");
    expect(r.length).toBeGreaterThan(0);
    expect(r.every((x) => x.url.startsWith("http"))).toBe(true);
  });
  it("alias/hoa-thuong trung curated giong nhau", () => {
    expect(learningResourcesFor("ReactJS")).toEqual(learningResourcesFor("React"));
    expect(learningResourcesFor("react.js")).toEqual(learningResourcesFor("React"));
  });
  it("ky nang la -> fallback 2 link tim kiem, chua ten da encode", () => {
    const r = learningResourcesFor("Blah Framework");
    expect(r).toHaveLength(2);
    const google = r.find((x) => x.url.includes("google.com"))!;
    const youtube = r.find((x) => x.url.includes("youtube.com"))!;
    expect(google.url).toContain(encodeURIComponent("Blah Framework"));
    expect(youtube.url).toContain(encodeURIComponent("Blah Framework"));
  });
  it("luon tra mang khong rong", () => {
    expect(learningResourcesFor("zzz").length).toBeGreaterThan(0);
    expect(learningResourcesFor("Python").length).toBeGreaterThan(0);
  });
});
```

- [ ] **Step 2: Chạy test để xác nhận fail**

Run: `npm test -- skills/__tests__/learning`
Expected: FAIL (module chưa tồn tại).

- [ ] **Step 3: Tạo `lib/skills/learning.ts`**

```ts
import { canonicalizeSkill } from "./taxonomy";

export type LearningResource = { label: string; url: string };

// Key = canonicalizeSkill(canonical label).key (khớp taxonomy). Link là URL ổn định (docs chính thức + roadmap).
export const LEARNING_RESOURCES: Record<string, LearningResource[]> = {
  react: [
    { label: "React docs", url: "https://react.dev/learn" },
    { label: "Roadmap", url: "https://roadmap.sh/react" },
  ],
  javascript: [
    { label: "MDN JavaScript", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript" },
    { label: "javascript.info", url: "https://javascript.info/" },
  ],
  typescript: [
    { label: "TypeScript Handbook", url: "https://www.typescriptlang.org/docs/handbook/intro.html" },
  ],
  "node.js": [
    { label: "Node.js docs", url: "https://nodejs.org/en/learn" },
    { label: "Roadmap", url: "https://roadmap.sh/nodejs" },
  ],
  "next.js": [
    { label: "Next.js Learn", url: "https://nextjs.org/learn" },
  ],
  "vue.js": [
    { label: "Vue docs", url: "https://vuejs.org/guide/introduction.html" },
  ],
  python: [
    { label: "Python docs", url: "https://docs.python.org/3/tutorial/" },
    { label: "Roadmap", url: "https://roadmap.sh/python" },
  ],
  go: [
    { label: "A Tour of Go", url: "https://go.dev/tour/" },
  ],
  java: [
    { label: "Java Tutorials", url: "https://dev.java/learn/" },
    { label: "Roadmap", url: "https://roadmap.sh/java" },
  ],
  "c#": [
    { label: "C# docs", url: "https://learn.microsoft.com/en-us/dotnet/csharp/" },
  ],
  php: [
    { label: "PHP Manual", url: "https://www.php.net/manual/en/" },
  ],
  sql: [
    { label: "SQLBolt", url: "https://sqlbolt.com/" },
  ],
  postgresql: [
    { label: "PostgreSQL Tutorial", url: "https://www.postgresqltutorial.com/" },
  ],
  mongodb: [
    { label: "MongoDB University", url: "https://learn.mongodb.com/" },
  ],
  docker: [
    { label: "Docker docs", url: "https://docs.docker.com/get-started/" },
    { label: "Roadmap", url: "https://roadmap.sh/docker" },
  ],
  kubernetes: [
    { label: "Kubernetes Basics", url: "https://kubernetes.io/docs/tutorials/kubernetes-basics/" },
  ],
  aws: [
    { label: "AWS Skill Builder", url: "https://skillbuilder.aws/" },
  ],
  git: [
    { label: "Pro Git", url: "https://git-scm.com/book/en/v2" },
  ],
  graphql: [
    { label: "GraphQL docs", url: "https://graphql.org/learn/" },
  ],
  "rest api": [
    { label: "REST API Tutorial", url: "https://restfulapi.net/" },
  ],
  "tailwind css": [
    { label: "Tailwind docs", url: "https://tailwindcss.com/docs/installation" },
  ],
};

// Trả tài nguyên học cho một kỹ năng: curated nếu có; ngược lại fallback link tìm kiếm tất định.
// Luôn trả mảng không rỗng.
export function learningResourcesFor(skillLabel: string): LearningResource[] {
  const { key, label } = canonicalizeSkill(skillLabel);
  const curated = LEARNING_RESOURCES[key];
  if (curated && curated.length > 0) return curated;
  return [
    {
      label: "Tìm khoá học",
      url: `https://www.google.com/search?q=${encodeURIComponent("học " + label)}`,
    },
    {
      label: "Video hướng dẫn",
      url: `https://www.youtube.com/results?search_query=${encodeURIComponent(label + " tutorial")}`,
    },
  ];
}
```

- [ ] **Step 4: Chạy test**

Run: `npm test -- skills/__tests__/learning`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/skills/learning.ts lib/skills/__tests__/learning.test.ts
git commit -m "feat(skills): learningResourcesFor curated + fallback tim kiem"
```

---

### Task 2: `components/jobs/SkillGap.tsx` — khối gợi ý học

**Files:**
- Create: `components/jobs/SkillGap.tsx`

**Interfaces:**
- Consumes: `learningResourcesFor` (Task 1).
- Produces: default export `SkillGap` (server component) — props `{ missing: string[] }`.

- [ ] **Step 1: Tạo `components/jobs/SkillGap.tsx`**

```tsx
import { learningResourcesFor } from "@/lib/skills/learning";

export default function SkillGap({ missing }: { missing: string[] }) {
  if (missing.length === 0) return null;
  return (
    <div className="mt-6 rounded-2xl border border-border bg-card p-4">
      <h2 className="text-sm font-semibold text-foreground">Kỹ năng nên bổ sung</h2>
      <ul className="mt-3 space-y-2">
        {missing.map((skill) => (
          <li key={skill} className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm">
            <span className="font-medium text-foreground">{skill}</span>
            {learningResourcesFor(skill).map((r) => (
              <a
                key={r.url}
                href={r.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-primary hover:underline"
              >
                {r.label}
              </a>
            ))}
          </li>
        ))}
      </ul>
    </div>
  );
}
```

- [ ] **Step 2: Kiểm biên dịch**

Run: `npx tsc --noEmit`
Expected: 0 lỗi (chưa ai import nên không ảnh hưởng nơi khác).

- [ ] **Step 3: Commit**

```bash
git add components/jobs/SkillGap.tsx
git commit -m "feat(skills): SkillGap khoi goi y hoc tu ky nang thieu"
```

---

### Task 3: Nối `/jobs/[id]/page.tsx` (chỉ CANDIDATE có kỹ năng)

**Files:**
- Modify: `app/jobs/[id]/page.tsx`

**Interfaces:**
- Consumes: `SkillGap` (Task 2); `skillMatch.missing` + `candidateSkillNames` (có sẵn trong file).

- [ ] **Step 1: Thêm import (cạnh `import CvPicker ...`, dòng ~10)**

```ts
import SkillGap from "@/components/jobs/SkillGap";
```

- [ ] **Step 2: Render `<SkillGap>` ngay sau khối `<SkillMatchCard>`**

Khối SkillMatchCard là `{isCandidate && (<SkillMatchCard match={skillMatch} emptyPrompt={...} />)}` (kết thúc ngay trước `{isCandidate && (<EvaluateFromJob`). Chèn NGAY SAU khối SkillMatchCard đó (trước block EvaluateFromJob):
```tsx
        {isCandidate && candidateSkillNames.length > 0 && (
          <SkillGap missing={skillMatch.missing} />
        )}
```

- [ ] **Step 3: Kiểm biên dịch + test + build**

Run: `npx tsc --noEmit` → 0 lỗi.
Run: `npm test` → toàn bộ xanh (learning test mới xanh).
Run: `npm run build` → thành công (route `/jobs/[id]` build sạch).

- [ ] **Step 4: Smoke thủ công (ghi chú — nếu chạy dev)**

Đăng nhập ứng viên có CV khai vài kỹ năng, mở tin có skills mà CV thiếu một phần: dưới widget độ khớp thấy "Kỹ năng nên bổ sung" liệt kê kỹ năng thiếu + link (curated cho skill phổ biến, fallback Google/YouTube cho skill lạ). Ứng viên khớp 100% (missing rỗng) hoặc CV trống kỹ năng: khối không hiện.

- [ ] **Step 5: Commit**

```bash
git add "app/jobs/[id]/page.tsx"
git commit -m "feat(skills): hien goi y hoc cho ky nang thieu tren trang tin"
```

---

## Self-Review

- **Spec coverage:** §1 `learning.ts`→Task1; §2 `SkillGap`→Task2; §3 page wiring (candidate-only + `candidateSkillNames.length > 0`)→Task3; §4 test→Task1 (component verify tsc/build). Đủ.
- **Placeholder scan:** mọi step có code/câu lệnh thật; `LEARNING_RESOURCES` có giá trị cụ thể (không placeholder).
- **Type consistency:** `learningResourcesFor(skillLabel): LearningResource[]` (Task1) dùng ở Task2; `SkillGap` props `{ missing: string[] }` (Task2) khớp lời gọi Task3 (`missing={skillMatch.missing}`); `skillMatch`/`candidateSkillNames` đã tồn tại trong page. Key map khớp `canonicalizeSkill(...).key`.
- **Thứ tự:** Task1 → Task2 (dùng learningResourcesFor) → Task3 (dùng SkillGap). Đúng.
