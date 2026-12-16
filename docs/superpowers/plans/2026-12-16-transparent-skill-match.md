# Transparent Skill Match Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Hiển thị cho ứng viên "Khớp X/Y kỹ năng (NN%)" + kỹ năng khớp/thiếu trên `/jobs/[id]`, tất định dựa trên skill taxonomy curated — không AI.

**Architecture:** Taxonomy + matcher là hàm thuần trong `lib/skills/*` (canonical hoá + đồng nghĩa + fallback chuẩn-hoá-exact). Trang chi tiết tin tính độ khớp on-the-fly từ kỹ năng CV mặc định + `JobDescription.skills`, render qua 1 server component. Không AI, không đổi schema.

**Tech Stack:** Next.js 16, React 19, Prisma 6, TypeScript, vitest, lucide-react, Tailwind.

## Global Constraints

- KHÔNG dùng AI khi khớp; KHÔNG đổi Prisma schema (không `db:push`).
- Taxonomy để trong CODE (không bảng DB), giống `lib/jobs/job-categories.ts`/`locations.ts`.
- Test co-located tại `lib/skills/__tests__/*.test.ts`, chạy `npm test` (vitest). Ưu tiên test hàm thuần; KHÔNG test chạm DB.
- Widget CHỈ cho role `CANDIDATE`; KHÔNG đụng view public / NTD / owner, KHÔNG đụng feature AI `Evaluation`.
- Nguồn kỹ năng ứng viên = CV `isDefault` (fallback CV `updatedAt` mới nhất). Nguồn yêu cầu = `JobDescription.skills` (tự do). Tin trống skills → ẩn widget.
- Điểm 1 chiều: mẫu số = số kỹ năng canonical tin yêu cầu; tử số = số đó mà ứng viên đáp ứng.
- `npx tsc --noEmit` 0 lỗi + `npm test` xanh khi kết thúc.

---

### Task 1: `lib/skills/taxonomy.ts` — chuẩn hoá + đồng nghĩa

**Files:**
- Create: `lib/skills/taxonomy.ts`
- Test: `lib/skills/__tests__/taxonomy.test.ts`

**Interfaces:**
- Produces:
  - `normalizeToken(raw: string): string` — lowercase, gộp khoảng trắng, bỏ dấu câu ở hai rìa.
  - `SKILL_ALIASES: Record<string, string>` — map **alias đã normalize → canonical display label**.
  - `canonicalizeSkill(raw: string): { key: string; label: string }` — `key` = khoá so khớp (alias→normalizeToken(canonical); lạ→normalizeToken(raw)); `label` = nhãn hiển thị (alias→canonical label; lạ→raw đã trim/gộp-space giữ nguyên hoa thường).

- [ ] **Step 1: Viết test thất bại `lib/skills/__tests__/taxonomy.test.ts`**

```ts
import { describe, it, expect } from "vitest";
import { normalizeToken, canonicalizeSkill, SKILL_ALIASES } from "../taxonomy";

describe("normalizeToken", () => {
  it("lowercase + trim + gop khoang trang", () => {
    expect(normalizeToken("  React   Native ")).toBe("react native");
  });
  it("bo dau cau o hai ria, giu o giua", () => {
    expect(normalizeToken(".Node.js,")).toBe("node.js");
  });
});

describe("canonicalizeSkill", () => {
  it("alias React quy ve cung key+label", () => {
    const a = canonicalizeSkill("ReactJS");
    const b = canonicalizeSkill("react.js");
    const c = canonicalizeSkill("React");
    expect(a.key).toBe(b.key);
    expect(b.key).toBe(c.key);
    expect(a.label).toBe("React");
  });
  it("js -> JavaScript, ts -> TypeScript", () => {
    expect(canonicalizeSkill("js").label).toBe("JavaScript");
    expect(canonicalizeSkill("TS").label).toBe("TypeScript");
  });
  it("token ngoai taxonomy -> fallback key normalize, label giu nguyen input trim", () => {
    const r = canonicalizeSkill("  Spring   Boot ");
    expect(r.key).toBe("spring boot");
    expect(r.label).toBe("Spring Boot");
  });
  it("hai cach viet token la nhung normalize giong nhau -> cung key", () => {
    expect(canonicalizeSkill("Spring boot").key).toBe(canonicalizeSkill("SPRING  BOOT").key);
  });
  it("SKILL_ALIASES dung khoa da normalize", () => {
    // moi khoa phai bang normalizeToken cua chinh no (tranh khoa chua hoa/khoang thua)
    for (const k of Object.keys(SKILL_ALIASES)) expect(k).toBe(normalizeToken(k));
  });
});
```

- [ ] **Step 2: Chạy test để xác nhận fail**

Run: `npm test -- skills/__tests__/taxonomy`
Expected: FAIL (module chưa tồn tại).

- [ ] **Step 3: Tạo `lib/skills/taxonomy.ts`**

```ts
// Chuẩn hoá token kỹ năng để so khớp: lowercase, gộp khoảng trắng, bỏ dấu câu ở hai rìa
// (giữ dấu ở giữa như "node.js", "c++", "ci/cd").
export function normalizeToken(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ")
    .replace(/^[\s.,;:!?•|/-]+|[\s.,;:!?•|/-]+$/g, "")
    .trim();
}

// alias (đã normalize) -> canonical display label. Seed tập IT phổ biến; mở rộng bằng cách thêm mục.
export const SKILL_ALIASES: Record<string, string> = {
  react: "React", reactjs: "React", "react.js": "React", "react js": "React",
  "react native": "React Native", "react-native": "React Native",
  node: "Node.js", nodejs: "Node.js", "node.js": "Node.js", "node js": "Node.js",
  js: "JavaScript", javascript: "JavaScript",
  ts: "TypeScript", typescript: "TypeScript",
  nextjs: "Next.js", "next.js": "Next.js", "next js": "Next.js",
  nuxt: "Nuxt.js", nuxtjs: "Nuxt.js",
  vue: "Vue.js", vuejs: "Vue.js", "vue.js": "Vue.js",
  angular: "Angular", angularjs: "Angular",
  express: "Express.js", expressjs: "Express.js",
  nestjs: "NestJS",
  html: "HTML", html5: "HTML", css: "CSS", css3: "CSS",
  tailwind: "Tailwind CSS", tailwindcss: "Tailwind CSS", "tailwind css": "Tailwind CSS",
  py: "Python", python: "Python",
  golang: "Go", go: "Go",
  "c#": "C#", csharp: "C#", "c sharp": "C#", dotnet: ".NET", ".net": ".NET",
  "c++": "C++", cpp: "C++",
  java: "Java", kotlin: "Kotlin",
  php: "PHP", laravel: "Laravel",
  ruby: "Ruby", rails: "Ruby on Rails", "ruby on rails": "Ruby on Rails",
  sql: "SQL", mysql: "MySQL", postgres: "PostgreSQL", postgresql: "PostgreSQL", psql: "PostgreSQL",
  mongo: "MongoDB", mongodb: "MongoDB", redis: "Redis",
  docker: "Docker", k8s: "Kubernetes", kubernetes: "Kubernetes",
  aws: "AWS", gcp: "Google Cloud", azure: "Azure",
  git: "Git", "ci/cd": "CI/CD", cicd: "CI/CD",
  rest: "REST API", "rest api": "REST API", restful: "REST API",
  graphql: "GraphQL", grpc: "gRPC",
  linux: "Linux",
};

// Trả khoá so khớp + nhãn hiển thị. Alias -> canonical; token lạ -> fallback (key normalize, label giữ input).
export function canonicalizeSkill(raw: string): { key: string; label: string } {
  const norm = normalizeToken(raw);
  const canonical = SKILL_ALIASES[norm];
  if (canonical) return { key: normalizeToken(canonical), label: canonical };
  return { key: norm, label: raw.trim().replace(/\s+/g, " ") };
}
```

- [ ] **Step 4: Chạy test**

Run: `npm test -- skills/__tests__/taxonomy`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/skills/taxonomy.ts lib/skills/__tests__/taxonomy.test.ts
git commit -m "feat(skills): taxonomy chuan hoa + dong nghia ky nang"
```

---

### Task 2: `lib/skills/match.ts` — parse + điểm khớp tất định

**Files:**
- Create: `lib/skills/match.ts`
- Test: `lib/skills/__tests__/match.test.ts`

**Interfaces:**
- Consumes: `canonicalizeSkill` (Task 1).
- Produces:
  - `parseSkillList(raw: string): string[]` — tách chuỗi kỹ năng → danh sách nhãn đã trim, dedup theo key.
  - `type SkillMatch = { matched: string[]; missing: string[]; total: number; percent: number }`.
  - `computeSkillMatch(candidate: string[], jobRequired: string[]): SkillMatch`.

- [ ] **Step 1: Viết test thất bại `lib/skills/__tests__/match.test.ts`**

```ts
import { describe, it, expect } from "vitest";
import { parseSkillList, computeSkillMatch } from "../match";

describe("parseSkillList", () => {
  it("tach theo phay/cham phay/xuong dong/bullet/pipe; trim; bo rong", () => {
    expect(parseSkillList("React, Node.js; TypeScript\n• Docker | Git")).toEqual([
      "React", "Node.js", "TypeScript", "Docker", "Git",
    ]);
    // luu y: canonical label cho alias (vd "node.js" -> "Node.js")? parseSkillList giu nhan goc da trim.
  });
  it("dedup theo key (React vs ReactJS)", () => {
    expect(parseSkillList("React, ReactJS, react.js")).toEqual(["React"]);
  });
  it("chuoi rong -> mang rong", () => {
    expect(parseSkillList("")).toEqual([]);
    expect(parseSkillList("   ")).toEqual([]);
  });
});

describe("computeSkillMatch", () => {
  it("giao/thieu + total + percent lam tron", () => {
    const r = computeSkillMatch(["ReactJS", "node", "git"], ["React", "Node.js", "TypeScript", "Docker"]);
    expect(r.matched).toEqual(["React", "Node.js"]);
    expect(r.missing).toEqual(["TypeScript", "Docker"]);
    expect(r.total).toBe(4);
    expect(r.percent).toBe(50);
  });
  it("JD rong -> total 0, percent 0", () => {
    expect(computeSkillMatch(["React"], [])).toEqual({ matched: [], missing: [], total: 0, percent: 0 });
  });
  it("ung vien rong -> matched rong, missing = toan bo", () => {
    const r = computeSkillMatch([], ["React", "Go"]);
    expect(r.matched).toEqual([]);
    expect(r.missing).toEqual(["React", "Go"]);
    expect(r.percent).toBe(0);
  });
  it("fallback khop khi trung chinh ta ngoai taxonomy", () => {
    const r = computeSkillMatch(["Spring Boot"], ["spring boot", "React"]);
    expect(r.matched).toEqual(["spring boot"]); // nhan hien thi theo JD (first occurrence)
    expect(r.missing).toEqual(["React"]);
  });
  it("JD co trung canonical -> chi tinh 1 lan", () => {
    const r = computeSkillMatch(["react"], ["React", "ReactJS"]);
    expect(r.total).toBe(1);
    expect(r.matched).toEqual(["React"]);
  });
});
```

- [ ] **Step 2: Chạy test để xác nhận fail**

Run: `npm test -- skills/__tests__/match`
Expected: FAIL (module chưa tồn tại).

- [ ] **Step 3: Tạo `lib/skills/match.ts`**

```ts
import { canonicalizeSkill } from "./taxonomy";

export type SkillMatch = {
  matched: string[];
  missing: string[];
  total: number;
  percent: number;
};

// Tách chuỗi kỹ năng tự do thành danh sách nhãn, dedup theo canonical key (giữ nhãn lần đầu).
// Không tách theo "/" hay "-" để tránh vỡ "CI/CD", "Node-RED".
export function parseSkillList(raw: string): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of raw.split(/[,;\n•|]+/)) {
    const label = part.trim().replace(/\s+/g, " ");
    if (!label) continue;
    const { key } = canonicalizeSkill(label);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(label);
  }
  return out;
}

// Điểm khớp 1 chiều (phía ứng viên): mẫu số = số kỹ năng canonical tin yêu cầu;
// tử số = số đó ứng viên đáp ứng. Nhãn hiển thị lấy theo cách viết của tin (first occurrence).
export function computeSkillMatch(candidate: string[], jobRequired: string[]): SkillMatch {
  const candKeys = new Set(candidate.map((s) => canonicalizeSkill(s).key));
  const seen = new Set<string>();
  const matched: string[] = [];
  const missing: string[] = [];
  for (const req of jobRequired) {
    const { key, label } = canonicalizeSkill(req);
    if (seen.has(key)) continue;
    seen.add(key);
    if (candKeys.has(key)) matched.push(label);
    else missing.push(label);
  }
  const total = seen.size;
  const percent = total ? Math.round((matched.length / total) * 100) : 0;
  return { matched, missing, total, percent };
}
```

- [ ] **Step 4: Chạy test**

Run: `npm test -- skills/__tests__/match`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/skills/match.ts lib/skills/__tests__/match.test.ts
git commit -m "feat(skills): parseSkillList + computeSkillMatch tat dinh"
```

---

### Task 3: `components/jobs/SkillMatch.tsx` — widget hiển thị

**Files:**
- Create: `components/jobs/SkillMatch.tsx`

**Interfaces:**
- Consumes: `type SkillMatch` (Task 2).
- Produces: default export `SkillMatchCard` (server component) — props `{ match: SkillMatch; hasCandidateSkills: boolean; editHref: string }`.

- [ ] **Step 1: Tạo `components/jobs/SkillMatch.tsx`**

```tsx
import Link from "next/link";
import { Check } from "lucide-react";
import type { SkillMatch } from "@/lib/skills/match";

export default function SkillMatchCard({
  match,
  hasCandidateSkills,
  editHref,
}: {
  match: SkillMatch;
  hasCandidateSkills: boolean;
  editHref: string;
}) {
  if (match.total === 0) return null;

  if (!hasCandidateSkills) {
    return (
      <div className="mt-6 rounded-2xl border border-border bg-card p-4 text-sm">
        <h2 className="font-semibold text-foreground">Độ khớp kỹ năng</h2>
        <p className="mt-1 text-muted-foreground">
          Thêm kỹ năng vào CV để xem độ khớp với tin này.
        </p>
        <Link href={editHref} className="mt-2 inline-block text-primary hover:underline">
          Cập nhật CV →
        </Link>
      </div>
    );
  }

  return (
    <div className="mt-6 rounded-2xl border border-border bg-card p-4">
      <h2 className="text-sm font-semibold text-foreground">Độ khớp kỹ năng</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Bạn đáp ứng{" "}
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

- [ ] **Step 2: Kiểm biên dịch**

Run: `npx tsc --noEmit`
Expected: không lỗi trong `SkillMatch.tsx` (lỗi ở `page.tsx` chỉ xuất hiện nếu Task 4 đã import — ở đây chưa, nên phải 0 lỗi toàn bộ).

- [ ] **Step 3: Commit**

```bash
git add components/jobs/SkillMatch.tsx
git commit -m "feat(skills): widget SkillMatch hien thi do khop"
```

---

### Task 4: Nối `/jobs/[id]/page.tsx` (chỉ CANDIDATE)

**Files:**
- Modify: `app/jobs/[id]/page.tsx`

**Interfaces:**
- Consumes: `computeSkillMatch`, `parseSkillList` (Task 2); `SkillMatchCard` (Task 3).

- [ ] **Step 1: Thêm import (đầu file, cạnh các import hiện có)**

```ts
import SkillMatchCard from "@/components/jobs/SkillMatch";
import { computeSkillMatch, parseSkillList } from "@/lib/skills/match";
```

- [ ] **Step 2: Truy vấn CV nguồn + tính độ khớp (trong nhánh isCandidate, sau khối `cvs = ...`)**

Chèn ngay sau phần gán `cvs` (khoảng dòng 67) và trước `applied`:
```ts
  const sourceCv = isCandidate
    ? await prisma.cV.findFirst({
        where: { userId: session.user.id },
        orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }],
        select: { id: true, skills: { select: { name: true } } },
      })
    : null;
  const candidateSkillNames = sourceCv?.skills.map((s) => s.name) ?? [];
  const skillMatch = computeSkillMatch(candidateSkillNames, parseSkillList(job.skills ?? ""));
```

- [ ] **Step 3: Render widget trong khối isCandidate (ngay trước `<EvaluateFromJob .../>`)**

Thay đoạn:
```tsx
        {isCandidate && (
          <EvaluateFromJob
```
thành:
```tsx
        {isCandidate && (
          <SkillMatchCard
            match={skillMatch}
            hasCandidateSkills={candidateSkillNames.length > 0}
            editHref={sourceCv ? `/cv/${sourceCv.id}` : "/dashboard"}
          />
        )}
        {isCandidate && (
          <EvaluateFromJob
```

- [ ] **Step 4: Kiểm biên dịch + test + build**

Run: `npx tsc --noEmit` → 0 lỗi.
Run: `npm test` → toàn bộ xanh (các test skills mới xanh).
Run: `npm run build` → thành công (route `/jobs/[id]` build sạch).

- [ ] **Step 5: Smoke thủ công (ghi chú — nếu chạy được dev)**

Chạy `npm run dev`, đăng nhập vai CANDIDATE có CV mặc định khai vài kỹ năng, mở một tin có `skills`: thấy "Bạn đáp ứng X/Y kỹ năng (NN%)" + chip khớp (✓) và thiếu. Mở tin không khai skills: widget ẩn. Ứng viên CV trống kỹ năng: thấy lời nhắc "Cập nhật CV →".

- [ ] **Step 6: Commit**

```bash
git add app/jobs/[id]/page.tsx
git commit -m "feat(skills): hien do khop ky nang tren trang chi tiet tin (ung vien)"
```

---

## Self-Review

- **Spec coverage:** §1 taxonomy→Task1; §2 match engine→Task2; §3 widget→Task3; §4 page wiring (CV mặc định fallback mới nhất, JD skills, chỉ CANDIDATE)→Task4; §5 test→TDD Task1-2. Không đổi schema (đúng spec). Evaluation AI không bị đụng (Task4 chỉ chèn widget, giữ EvaluateFromJob).
- **Placeholder scan:** mọi step có code/câu lệnh thật; không TODO/placeholder.
- **Type consistency:** `canonicalizeSkill → { key, label }` (Task1) dùng ở Task2; `SkillMatch`/`computeSkillMatch`/`parseSkillList` (Task2) dùng ở Task3/Task4; `SkillMatchCard` props (Task3) khớp lời gọi Task4.
- **Lưu ý refine so với spec:** spec nhắc `displayOf(canonicalKey)` — triển khai gộp vào `canonicalizeSkill` trả `{ key, label }` (gọn hơn, cùng mục tiêu). `parseSkillList` KHÔNG tách theo `/`,`-` để tránh vỡ "CI/CD"/"Node-RED" (spec có liệt kê `/` — bỏ có chủ đích).
