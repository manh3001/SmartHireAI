# Advanced Job Search Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Nâng `/jobs` lên lọc multi-select + chip xoá được + sắp xếp + lọc ngày đăng + khoảng lương + Remote/Hybrid/Onsite, mở rộng additive trên bộ builder raw-SQL hiện có.

**Architecture:** Giữ 4 lớp raw-SQL (`job-sql` → `search-query`/`facets` → `cursor` → `search`). Filter đơn thành mảng (`= ANY`), lương thành overlap khoảng, thêm `sort` + `workMode`. Toàn bộ logic truy vấn/URL là hàm thuần, unit-test bằng vitest không chạm DB; component React giữ mỏng.

**Tech Stack:** Next.js 16, React 19, Prisma 6 (Neon Postgres, `$queryRawUnsafe`), TypeScript, vitest + jsdom.

## Global Constraints

- Prisma pinned v6 — KHÔNG nâng v7.
- Mọi lệnh Prisma/DB chạy qua npm script (đã bọc `NODE_OPTIONS=--dns-result-order=ipv4first`): `npm run db:push`.
- Tham số truy vấn LUÔN qua `push()`/param hoá — không nội suy chuỗi người dùng vào SQL.
- Test co-located tại `lib/jobs/__tests__/*.test.ts`, chạy `npm test` (vitest). KHÔNG viết test chạm DB.
- KHÔNG đụng saved alert (`alerts.ts`, `matchesAlert`, `AlertCriteria`) — giữ đơn-giá-trị, zero-risk.
- KHÔNG làm skill taxonomy / đồng nghĩa / autocomplete (vòng sau).
- Tiếng Việt cho nhãn UI; tên test theo style hiện có (không dấu được).

---

### Task 1: Schema `WorkMode` + hằng số field

**Files:**
- Modify: `prisma/schema.prisma` (model `JobDescription` ~L149-171; thêm enum gần `EmploymentType` ~L193)
- Modify: `lib/jobs/job-fields.ts`

**Interfaces:**
- Produces: enum Prisma `WorkMode { ONSITE REMOTE HYBRID }`, cột `JobDescription.workMode WorkMode?`; TS `WorkMode`, `WORK_MODES`, `WORK_MODE_LABELS`.

- [ ] **Step 1: Thêm enum + field vào schema**

Trong `prisma/schema.prisma`, thêm vào `model JobDescription` (sau dòng `category String?`):
```prisma
  workMode        WorkMode?
```
Thêm enum (cạnh `enum EmploymentType`):
```prisma
enum WorkMode {
  ONSITE
  REMOTE
  HYBRID
}
```

- [ ] **Step 2: Thêm hằng số TS vào `lib/jobs/job-fields.ts`**

Chèn sau khối `EXPERIENCE_LEVEL_LABELS` (sau L34):
```ts
export type WorkMode = "ONSITE" | "REMOTE" | "HYBRID";

export const WORK_MODES = [
  "ONSITE",
  "REMOTE",
  "HYBRID",
] as const satisfies readonly WorkMode[];

export const WORK_MODE_LABELS: Record<WorkMode, string> = {
  ONSITE: "Tại văn phòng",
  REMOTE: "Remote",
  HYBRID: "Hybrid",
};
```

- [ ] **Step 3: Generate client + đẩy schema**

Run: `npx prisma generate` rồi `npm run db:push`
Expected: `prisma generate` báo generated; `db:push` báo "Your database is now in sync" (hoặc đã sync). Rows cũ có `workMode = NULL`.

- [ ] **Step 4: Kiểm biên dịch**

Run: `npx tsc --noEmit`
Expected: không lỗi liên quan `WorkMode`/`workMode`.

- [ ] **Step 5: Commit**

```bash
git add prisma/schema.prisma lib/jobs/job-fields.ts
git commit -m "feat(jobs): them WorkMode enum + field workMode"
```

---

### Task 2: `job-sql.ts` — multi-select, khoảng lương, ngày đăng, workMode

**Files:**
- Modify: `lib/jobs/job-sql.ts`
- Test: `lib/jobs/__tests__/job-sql.test.ts`

**Interfaces:**
- Consumes: `WorkMode` (Task 1), `makePush`.
- Produces: `JobFilterInput` mới:
```ts
type JobFilterInput = {
  term?: string;
  employmentType?: string | string[];
  experienceLevel?: string | string[];
  workMode?: string | string[];
  location?: string | string[];
  category?: string;
  salaryMinMillions?: number | null;
  salaryMaxMillions?: number | null;
  postedWithinDays?: number | null;
};
```
  `appendFilters(input, push, exclude?)` với `exclude: "employmentType" | "experienceLevel" | "category" | "workMode" | "location"`. Giữ trả `{ clauses: string[]; nqRef: string | null }` và `MILLION`, `SEARCH_EXPR` như cũ.

- [ ] **Step 1: Viết test thất bại (bổ sung vào job-sql.test.ts)**

Thêm các test sau vào `describe("appendFilters", ...)`:
```ts
  it("multi-select employmentType -> = ANY cast mang", () => {
    const params: unknown[] = [];
    const { clauses } = appendFilters(
      { employmentType: ["FULL_TIME", "PART_TIME"] },
      makePush(params),
    );
    expect(clauses).toContain(`"employmentType" = ANY($1::"EmploymentType"[])`);
    expect(params).toEqual([["FULL_TIME", "PART_TIME"]]);
  });

  it("string don van chay (backward-compat) -> = ANY mot phan tu", () => {
    const params: unknown[] = [];
    const { clauses } = appendFilters({ experienceLevel: "SENIOR" }, makePush(params));
    expect(clauses).toContain(`"experienceLevel" = ANY($1::"ExperienceLevel"[])`);
    expect(params).toEqual([["SENIOR"]]);
  });

  it("workMode multi -> = ANY cast WorkMode", () => {
    const params: unknown[] = [];
    const { clauses } = appendFilters({ workMode: ["REMOTE", "HYBRID"] }, makePush(params));
    expect(clauses).toContain(`"workMode" = ANY($1::"WorkMode"[])`);
    expect(params).toEqual([["REMOTE", "HYBRID"]]);
  });

  it("location mang -> OR nhieu ILIKE, moi gia tri mot param", () => {
    const params: unknown[] = [];
    const { clauses } = appendFilters({ location: ["Hà Nội", "Đà Nẵng"] }, makePush(params));
    expect(clauses).toContain(`(location ILIKE '%'||$1||'%' OR location ILIKE '%'||$2||'%')`);
    expect(params).toEqual(["Hà Nội", "Đà Nẵng"]);
  });

  it("khoang luong -> yeu cau co luong + 2 bien COALESCE", () => {
    const params: unknown[] = [];
    const { clauses } = appendFilters({ salaryMinMillions: 15, salaryMaxMillions: 30 }, makePush(params));
    expect(clauses).toContain(`("salaryMin" IS NOT NULL OR "salaryMax" IS NOT NULL)`);
    expect(clauses).toContain(`COALESCE("salaryMax","salaryMin") >= $1`);
    expect(clauses).toContain(`COALESCE("salaryMin","salaryMax") <= $2`);
    expect(params).toEqual([15 * 1_000_000, 30 * 1_000_000]);
  });

  it("chi salaryMin -> chi rang buoc can duoi", () => {
    const params: unknown[] = [];
    const { clauses } = appendFilters({ salaryMinMillions: 20 }, makePush(params));
    expect(clauses).toContain(`COALESCE("salaryMax","salaryMin") >= $1`);
    expect(clauses.some((c) => c.includes("<="))).toBe(false);
    expect(params).toEqual([20 * 1_000_000]);
  });

  it("postedWithinDays -> clause createdAt >= timestamptz param", () => {
    const params: unknown[] = [];
    const { clauses } = appendFilters({ postedWithinDays: 7 }, makePush(params));
    expect(clauses).toContain(`"createdAt" >= $1::timestamptz`);
    expect(typeof params[0]).toBe("string"); // ISO cutoff
  });

  it("exclude workMode bo qua chieu workMode", () => {
    const params: unknown[] = [];
    const { clauses } = appendFilters(
      { workMode: ["REMOTE"], category: "it" },
      makePush(params),
      "workMode",
    );
    expect(clauses.some((c) => c.includes(`"workMode"`))).toBe(false);
    expect(clauses).toContain(`category = $1`);
  });
```
Cập nhật test cũ `"moi filter qua param, enum co cast"`: đổi kỳ vọng `"employmentType" = $1::"EmploymentType"` → `"employmentType" = ANY($1::"EmploymentType"[])` và `"experienceLevel" = ANY($2::"ExperienceLevel"[])`; đổi `salaryMillions: 15` → `salaryMinMillions: 15` và bỏ phần salary cũ khỏi kỳ vọng (nay là 2 biến COALESCE — tách sang test riêng ở trên); giữ `category = $3` nhưng chú ý index param đổi theo mảng (sẽ là `$1,$2` cho 2 enum mảng, `$3` category, `$4` salary). Điều chỉnh mảng `params` kỳ vọng thành `[["FULL_TIME"], ["SENIOR"], "it", 15 * 1_000_000]`.
Test cũ `"location -> them clause ILIKE voi param"` và `"location rong/khoang trang -> bo qua"`: đổi để location mảng; `{ location: ["Hà Nội"] }` → `(location ILIKE '%'||$1||'%')` (một phần tử vẫn bọc ngoặc OR một nhánh). `{ location: ["   "] }` và `{ location: [] }` → bỏ qua.

- [ ] **Step 2: Chạy test để xác nhận fail**

Run: `npm test -- job-sql`
Expected: FAIL (chưa có mảng/ANY/khoảng lương).

- [ ] **Step 3: Viết lại `lib/jobs/job-sql.ts`**

```ts
export const MILLION = 1_000_000;

// Vùng văn bản để so khớp: bỏ dấu + lowercase, ghép các trường (khớp index trong prisma/search-setup.sql).
export const SEARCH_EXPR =
  `immutable_unaccent(lower(coalesce(title,'')||' '||coalesce(company,'')||' '||coalesce(location,'')||' '||coalesce(skills,'')||' '||coalesce("rawText",'')))`;

export type JobFilterInput = {
  term?: string;
  employmentType?: string | string[];
  experienceLevel?: string | string[];
  workMode?: string | string[];
  location?: string | string[];
  category?: string;
  salaryMinMillions?: number | null;
  salaryMaxMillions?: number | null;
  postedWithinDays?: number | null;
};

export type FacetExclude =
  | "employmentType"
  | "experienceLevel"
  | "category"
  | "workMode"
  | "location";

export function makePush(params: unknown[]): (v: unknown) => string {
  return (v: unknown) => {
    params.push(v);
    return `$${params.length}`;
  };
}

// Chuẩn hoá 1 giá trị/ mảng -> mảng string đã trim, bỏ rỗng.
function toList(v: string | string[] | undefined): string[] {
  if (v == null) return [];
  const arr = Array.isArray(v) ? v : [v];
  return arr.map((s) => s.trim()).filter((s) => s.length > 0);
}

export function appendFilters(
  input: JobFilterInput,
  push: (v: unknown) => string,
  exclude?: FacetExclude,
): { clauses: string[]; nqRef: string | null } {
  const clauses: string[] = [`"isPublic" = true`];
  const term = (input.term ?? "").trim();
  let nqRef: string | null = null;

  if (term) {
    const p = push(term);
    nqRef = `immutable_unaccent(lower(${p}))`;
    clauses.push(`(${SEARCH_EXPR} ILIKE '%'||${nqRef}||'%' OR ${nqRef} <% ${SEARCH_EXPR})`);
  }

  const et = toList(input.employmentType);
  if (et.length && exclude !== "employmentType")
    clauses.push(`"employmentType" = ANY(${push(et)}::"EmploymentType"[])`);

  const el = toList(input.experienceLevel);
  if (el.length && exclude !== "experienceLevel")
    clauses.push(`"experienceLevel" = ANY(${push(el)}::"ExperienceLevel"[])`);

  const wm = toList(input.workMode);
  if (wm.length && exclude !== "workMode")
    clauses.push(`"workMode" = ANY(${push(wm)}::"WorkMode"[])`);

  if (input.category && exclude !== "category")
    clauses.push(`category = ${push(input.category)}`);

  const locs = toList(input.location);
  if (locs.length && exclude !== "location") {
    const ors = locs.map((l) => `location ILIKE '%'||${push(l)}||'%'`);
    clauses.push(`(${ors.join(" OR ")})`);
  }

  const hasMin = input.salaryMinMillions != null;
  const hasMax = input.salaryMaxMillions != null;
  if (hasMin || hasMax) {
    clauses.push(`("salaryMin" IS NOT NULL OR "salaryMax" IS NOT NULL)`);
    if (hasMin)
      clauses.push(`COALESCE("salaryMax","salaryMin") >= ${push(input.salaryMinMillions! * MILLION)}`);
    if (hasMax)
      clauses.push(`COALESCE("salaryMin","salaryMax") <= ${push(input.salaryMaxMillions! * MILLION)}`);
  }

  if (input.postedWithinDays != null && input.postedWithinDays > 0) {
    const cutoff = new Date(Date.now() - input.postedWithinDays * 86_400_000).toISOString();
    clauses.push(`"createdAt" >= ${push(cutoff)}::timestamptz`);
  }

  return { clauses, nqRef };
}
```

- [ ] **Step 4: Chạy test**

Run: `npm test -- job-sql`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/jobs/job-sql.ts lib/jobs/__tests__/job-sql.test.ts
git commit -m "feat(jobs): multi-select + khoang luong + ngay dang + workMode trong appendFilters"
```

---

### Task 3: `cursor.ts` — chế độ cursor theo sort

**Files:**
- Modify: `lib/jobs/cursor.ts`
- Test: `lib/jobs/__tests__/cursor.test.ts`

**Interfaces:**
- Produces: `nextCursorFrom(p: { cursorMode: "keyset" | "offset"; rows; limit; prevOffset })`. `SearchCursor`, `encode/decodeCursor` không đổi.

- [ ] **Step 1: Sửa test (cursor.test.ts)**

Đổi 3 test `nextCursorFrom`: thay `hasTerm: false` → `cursorMode: "keyset"` và `hasTerm: true` → `cursorMode: "offset"`:
```ts
  it("khong con trang sau (rows <= limit) -> null", () => {
    expect(nextCursorFrom({ cursorMode: "keyset", rows: rows.slice(0, 20), limit: 20, prevOffset: 0 })).toBeNull();
  });
  it("keyset -> cursor tu row thu 'limit'", () => {
    const c = nextCursorFrom({ cursorMode: "keyset", rows, limit: 20, prevOffset: 0 });
    expect(c).toEqual({ mode: "keyset", createdAt: rows[19].createdAt, id: "id19" });
  });
  it("offset -> offset += limit", () => {
    const c = nextCursorFrom({ cursorMode: "offset", rows, limit: 20, prevOffset: 40 });
    expect(c).toEqual({ mode: "offset", offset: 60 });
  });
```

- [ ] **Step 2: Chạy test để xác nhận fail**

Run: `npm test -- cursor`
Expected: FAIL (`cursorMode` chưa tồn tại).

- [ ] **Step 3: Sửa `nextCursorFrom` trong `lib/jobs/cursor.ts`**

Thay định nghĩa `nextCursorFrom` (L24-35):
```ts
// rows đã lấy limit+1 để biết còn trang sau. cursorMode: "keyset" cho sort newest,
// "offset" cho relevance & salary (ORDER BY không keyset được an toàn).
export function nextCursorFrom(p: {
  cursorMode: "keyset" | "offset";
  rows: { id: string; createdAt: Date | string }[];
  limit: number;
  prevOffset: number;
}): SearchCursor | null {
  if (p.rows.length <= p.limit) return null;
  if (p.cursorMode === "offset") return { mode: "offset", offset: p.prevOffset + p.limit };
  const last = p.rows[p.limit - 1];
  const createdAt = typeof last.createdAt === "string" ? last.createdAt : last.createdAt.toISOString();
  return { mode: "keyset", createdAt, id: last.id };
}
```

- [ ] **Step 4: Chạy test**

Run: `npm test -- cursor`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/jobs/cursor.ts lib/jobs/__tests__/cursor.test.ts
git commit -m "refactor(jobs): nextCursorFrom nhan cursorMode thay cho hasTerm"
```

---

### Task 4: `search-query.ts` — sort + `resolveSort`

**Files:**
- Modify: `lib/jobs/search-query.ts`
- Test: `lib/jobs/__tests__/search-query.test.ts`

**Interfaces:**
- Consumes: `JobFilterInput` (Task 2), `SEARCH_EXPR`, `appendFilters`, `makePush`.
- Produces:
```ts
type SortMode = "relevance" | "newest" | "salary";
function resolveSort(input: { term?: string; sort?: SortMode }): SortMode;
type SearchQueryInput = JobFilterInput & { cursor?: SearchCursor | null; limit: number; sort?: SortMode };
function buildSearchSql(input): { sql: string; params: unknown[] };
```
  `cursorModeFor(sort): "keyset" | "offset"` — export để `search.ts` dùng.

- [ ] **Step 1: Thêm test (search-query.test.ts)**

Thêm vào `describe("buildSearchSql", ...)`:
```ts
  it("sort newest tuong minh (co term) -> createdAt, keyset, khong OFFSET", () => {
    const { sql } = buildSearchSql({ term: "react", limit: 20, sort: "newest" });
    expect(sql).toContain(`ORDER BY "createdAt" DESC, id DESC`);
    expect(sql).not.toContain("OFFSET");
  });

  it("sort salary -> order salaryMax NULLS LAST + OFFSET", () => {
    const { sql } = buildSearchSql({ limit: 20, sort: "salary", cursor: { mode: "offset", offset: 20 } });
    expect(sql).toContain(`ORDER BY "salaryMax" DESC NULLS LAST, "createdAt" DESC, id DESC`);
    expect(sql).toContain("OFFSET");
  });

  it("co term, khong sort -> mac dinh relevance", () => {
    const { sql } = buildSearchSql({ term: "react", limit: 20 });
    expect(sql).toContain("word_similarity(");
  });

  it("khong term, xin relevance -> roi ve newest keyset", () => {
    const { sql } = buildSearchSql({ limit: 20, sort: "relevance" });
    expect(sql).toContain(`ORDER BY "createdAt" DESC, id DESC`);
    expect(sql).not.toContain("word_similarity(");
  });
```
Thêm `describe` mới:
```ts
import { buildSearchSql, resolveSort, cursorModeFor } from "../search-query";

describe("resolveSort", () => {
  it("salary giu nguyen", () => expect(resolveSort({ sort: "salary" })).toBe("salary"));
  it("newest giu nguyen", () => expect(resolveSort({ term: "x", sort: "newest" })).toBe("newest"));
  it("co term mac dinh relevance", () => expect(resolveSort({ term: "x" })).toBe("relevance"));
  it("khong term mac dinh newest", () => expect(resolveSort({})).toBe("newest"));
  it("xin relevance nhung khong term -> newest", () => expect(resolveSort({ sort: "relevance" })).toBe("newest"));
});

describe("cursorModeFor", () => {
  it("newest -> keyset", () => expect(cursorModeFor("newest")).toBe("keyset"));
  it("relevance -> offset", () => expect(cursorModeFor("relevance")).toBe("offset"));
  it("salary -> offset", () => expect(cursorModeFor("salary")).toBe("offset"));
});
```

- [ ] **Step 2: Chạy test để xác nhận fail**

Run: `npm test -- search-query`
Expected: FAIL (`resolveSort`/`cursorModeFor`/sort chưa có).

- [ ] **Step 3: Viết lại `lib/jobs/search-query.ts`**

```ts
import { SEARCH_EXPR, makePush, appendFilters, type JobFilterInput } from "./job-sql";
import type { SearchCursor } from "./cursor";

export type SortMode = "relevance" | "newest" | "salary";

export type SearchQueryInput = JobFilterInput & {
  cursor?: SearchCursor | null;
  limit: number;
  sort?: SortMode;
};

const COLS =
  `id, title, company, "rawText", "createdAt", location, "employmentType", "experienceLevel", "workMode", skills, "salaryMin", "salaryMax", "salaryNegotiable", category, ` +
  `(SELECT COUNT(*)::int FROM "Application" WHERE "Application"."jobId" = "JobDescription".id) AS "applicationCount"`;

// relevance chỉ hợp lệ khi có từ khoá; nếu không có term mà xin relevance -> newest.
export function resolveSort(input: { term?: string; sort?: SortMode }): SortMode {
  const hasTerm = !!(input.term ?? "").trim();
  if (input.sort === "salary") return "salary";
  if (input.sort === "newest") return "newest";
  if (input.sort === "relevance") return hasTerm ? "relevance" : "newest";
  return hasTerm ? "relevance" : "newest";
}

export function cursorModeFor(sort: SortMode): "keyset" | "offset" {
  return sort === "newest" ? "keyset" : "offset";
}

export function buildSearchSql(input: SearchQueryInput): { sql: string; params: unknown[] } {
  const params: unknown[] = [];
  const push = makePush(params);
  const { clauses, nqRef } = appendFilters(input, push);
  const sort = resolveSort(input);
  const takeP = push(input.limit + 1);

  let orderBy: string;
  let tail: string;

  if (sort === "relevance" && nqRef) {
    orderBy = `ORDER BY word_similarity(${nqRef}, ${SEARCH_EXPR}) DESC, "createdAt" DESC, id DESC`;
    const offset = input.cursor && input.cursor.mode === "offset" ? input.cursor.offset : 0;
    tail = `LIMIT ${takeP} OFFSET ${push(offset)}`;
  } else if (sort === "salary") {
    orderBy = `ORDER BY "salaryMax" DESC NULLS LAST, "createdAt" DESC, id DESC`;
    const offset = input.cursor && input.cursor.mode === "offset" ? input.cursor.offset : 0;
    tail = `LIMIT ${takeP} OFFSET ${push(offset)}`;
  } else {
    // newest (keyset)
    if (input.cursor && input.cursor.mode === "keyset") {
      const ca = push(input.cursor.createdAt);
      const idp = push(input.cursor.id);
      clauses.push(`("createdAt", id) < (${ca}::timestamptz, ${idp})`);
    }
    orderBy = `ORDER BY "createdAt" DESC, id DESC`;
    tail = `LIMIT ${takeP}`;
  }

  const sql = `SELECT ${COLS} FROM "JobDescription" WHERE ${clauses.join(" AND ")} ${orderBy} ${tail}`;
  return { sql, params };
}
```

- [ ] **Step 4: Chạy test**

Run: `npm test -- search-query`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/jobs/search-query.ts lib/jobs/__tests__/search-query.test.ts
git commit -m "feat(jobs): sort relevance/newest/salary + resolveSort + cot workMode"
```

---

### Task 5: `facets.ts` + `search.ts` — facet workMode & location, nối sort/cursor

**Files:**
- Modify: `lib/jobs/facets.ts`
- Modify: `lib/jobs/search.ts`
- Test: `lib/jobs/__tests__/facets.test.ts` (TẠO MỚI)

**Interfaces:**
- Consumes: `appendFilters`, `FacetExclude` (Task 2); `resolveSort`, `cursorModeFor` (Task 4); `nextCursorFrom` (Task 3).
- Produces:
```ts
type FacetDimension = "employmentType" | "experienceLevel" | "category" | "workMode" | "location";
type FacetCounts = {
  employmentType: Record<string, number>;
  experienceLevel: Record<string, number>;
  category: Record<string, number>;
  workMode: Record<string, number>;
  location: Record<string, number>;
};
type JobRow = { ...; workMode: WorkMode | null; ... };  // thêm workMode
type SearchInput = JobFilterInput & { cursor?; limit?; sort?: SortMode };
```

- [ ] **Step 1: Viết test mới `lib/jobs/__tests__/facets.test.ts`**

```ts
import { describe, it, expect } from "vitest";
import { buildFacetSql } from "../facets";

describe("buildFacetSql", () => {
  it("dem theo cot + loai chinh chieu do (exclude)", () => {
    const { sql } = buildFacetSql("employmentType", { employmentType: ["FULL_TIME"], category: "it" });
    expect(sql).toContain(`SELECT "employmentType" AS key, COUNT(*)::int AS count`);
    expect(sql).toContain("GROUP BY");
    // chieu dang dem bi loai -> khong co rang buoc employmentType trong WHERE
    expect(sql).not.toContain(`"employmentType" = ANY`);
    expect(sql).toContain("category = $1");
  });

  it("workMode facet dem cot workMode", () => {
    const { sql } = buildFacetSql("workMode", {});
    expect(sql).toContain(`SELECT "workMode" AS key`);
    expect(sql).toContain(`"workMode" IS NOT NULL`);
  });

  it("location facet dem chuoi location (co group)", () => {
    const { sql } = buildFacetSql("location", {});
    expect(sql).toContain(`SELECT location AS key`);
    expect(sql).toContain("GROUP BY location");
  });
});
```

- [ ] **Step 2: Chạy test để xác nhận fail**

Run: `npm test -- facets`
Expected: FAIL (dimension `workMode`/`location` chưa hỗ trợ).

- [ ] **Step 3: Viết lại `lib/jobs/facets.ts`**

```ts
import { makePush, appendFilters, type JobFilterInput, type FacetExclude } from "./job-sql";

export type FacetDimension = FacetExclude;

function colOf(dim: FacetDimension): string {
  return dim === "category" || dim === "location" ? dim : `"${dim}"`;
}

export function buildFacetSql(
  dimension: FacetDimension,
  input: JobFilterInput,
): { sql: string; params: unknown[] } {
  const params: unknown[] = [];
  const push = makePush(params);
  const { clauses } = appendFilters(input, push, dimension);
  const col = colOf(dimension);
  const sql =
    `SELECT ${col} AS key, COUNT(*)::int AS count FROM "JobDescription" ` +
    `WHERE ${clauses.join(" AND ")} AND ${col} IS NOT NULL GROUP BY ${col}`;
  return { sql, params };
}
```

- [ ] **Step 4: Cập nhật `lib/jobs/search.ts`**

Sửa `JobRow` thêm `workMode`, `FacetCounts` thêm 2 chiều, dùng sort/cursorMode:
```ts
import prisma from "@/lib/db/prisma";
import { buildSearchSql, resolveSort, cursorModeFor, type SortMode } from "./search-query";
import { buildFacetSql, type FacetDimension } from "./facets";
import { decodeCursor, encodeCursor, nextCursorFrom } from "./cursor";
import type { JobFilterInput } from "./job-sql";
import type { EmploymentType, ExperienceLevel, WorkMode } from "./job-fields";

export type JobRow = {
  id: string; title: string; company: string; rawText: string; createdAt: Date;
  location: string | null; employmentType: EmploymentType | null; experienceLevel: ExperienceLevel | null;
  workMode: WorkMode | null;
  skills: string; salaryMin: number | null; salaryMax: number | null; salaryNegotiable: boolean; category: string | null;
  applicationCount: number;
};

export type FacetCounts = {
  employmentType: Record<string, number>;
  experienceLevel: Record<string, number>;
  category: Record<string, number>;
  workMode: Record<string, number>;
  location: Record<string, number>;
};

export type SearchInput = JobFilterInput & { cursor?: string | null; limit?: number; sort?: SortMode };

export async function searchJobs(input: SearchInput): Promise<{ items: JobRow[]; nextCursor: string | null }> {
  const limit = input.limit ?? 20;
  const cursor = decodeCursor(input.cursor);
  const sort = resolveSort(input);
  const { sql, params } = buildSearchSql({ ...input, cursor, limit, sort });
  const rows = await prisma.$queryRawUnsafe<JobRow[]>(sql, ...params);
  const prevOffset = cursor && cursor.mode === "offset" ? cursor.offset : 0;
  const next = nextCursorFrom({ cursorMode: cursorModeFor(sort), rows, limit, prevOffset });
  return { items: rows.slice(0, limit), nextCursor: next ? encodeCursor(next) : null };
}

export async function jobFacets(input: JobFilterInput): Promise<FacetCounts> {
  const dims: FacetDimension[] = ["employmentType", "experienceLevel", "category", "workMode", "location"];
  const results = await Promise.all(
    dims.map(async (dim) => {
      const { sql, params } = buildFacetSql(dim, input);
      const rows = await prisma.$queryRawUnsafe<{ key: string | null; count: number }[]>(sql, ...params);
      const map: Record<string, number> = {};
      for (const r of rows) if (r.key != null) map[r.key] = Number(r.count);
      return [dim, map] as const;
    }),
  );
  return Object.fromEntries(results) as FacetCounts;
}
```

- [ ] **Step 5: Chạy test + biên dịch**

Run: `npm test -- facets` → PASS. Rồi `npx tsc --noEmit`
Expected: không lỗi (JobCard/JobsBrowser nhận thêm `workMode` tương thích vì optional ở JobCardData — nếu tsc báo thiếu, bổ sung `workMode` optional vào `JobCardData` ở `components/JobCard.tsx`, bước 6).

- [ ] **Step 6 (nếu tsc báo thiếu): thêm `workMode` vào `JobCardData`**

Trong `components/JobCard.tsx`, type `JobCardData`, thêm dòng: `workMode?: string | null;`

- [ ] **Step 7: Commit**

```bash
git add lib/jobs/facets.ts lib/jobs/search.ts lib/jobs/__tests__/facets.test.ts components/JobCard.tsx
git commit -m "feat(jobs): facet workMode + location, noi sort/cursorMode vao searchJobs"
```

---

### Task 6: `search-params.ts` — parse/validate + helper URL cho chip & sort

**Files:**
- Create: `lib/jobs/search-params.ts`
- Test: `lib/jobs/__tests__/search-params.test.ts` (TẠO MỚI)

**Interfaces:**
- Consumes: `EMPLOYMENT_TYPES`, `EXPERIENCE_LEVELS`, `WORK_MODES` (job-fields), `JOB_CATEGORIES` (job-categories), `LOCATION_OPTIONS` (locations), `SALARY_FILTER_STEPS` (salary), `JobFilterInput`, `SortMode`.
- Produces:
```ts
type RawParams = Record<string, string | string[] | undefined>;
type ParsedSearch = { filter: JobFilterInput; sort?: SortMode };
function parseJobSearchParams(raw: RawParams): ParsedSearch;
type Chip = { paramKey: string; value: string; label: string };
function activeFilterChips(raw: RawParams): Chip[];
function hrefWithout(raw: RawParams, paramKey: string, value: string): string; // "/jobs?..."
function hrefWithSort(raw: RawParams, sort: SortMode): string;
```

- [ ] **Step 1: Viết test `lib/jobs/__tests__/search-params.test.ts`**

```ts
import { describe, it, expect } from "vitest";
import { parseJobSearchParams, activeFilterChips, hrefWithout, hrefWithSort } from "../search-params";

describe("parseJobSearchParams", () => {
  it("mang param hop le qua whitelist, loai gia tri la", () => {
    const { filter } = parseJobSearchParams({
      type: ["FULL_TIME", "BOGUS"],
      level: "SENIOR",
      workMode: ["REMOTE", "HYBRID", "X"],
      location: ["Hà Nội"],
      category: "zzz",
      q: "react",
    });
    expect(filter.employmentType).toEqual(["FULL_TIME"]);
    expect(filter.experienceLevel).toEqual(["SENIOR"]);
    expect(filter.workMode).toEqual(["REMOTE", "HYBRID"]);
    expect(filter.location).toEqual(["Hà Nội"]);
    expect(filter.category).toBeUndefined(); // "zzz" khong hop le
    expect(filter.term).toBe("react");
  });

  it("salary min/max chi nhan buoc hop le; postedWithinDays whitelist", () => {
    const { filter } = parseJobSearchParams({ salaryMin: "15", salaryMax: "999", posted: "7" });
    expect(filter.salaryMinMillions).toBe(15);
    expect(filter.salaryMaxMillions).toBeUndefined(); // 999 khong trong SALARY_FILTER_STEPS
    expect(filter.postedWithinDays).toBe(7);
  });

  it("sort whitelist", () => {
    expect(parseJobSearchParams({ sort: "salary" }).sort).toBe("salary");
    expect(parseJobSearchParams({ sort: "nope" }).sort).toBeUndefined();
  });
});

describe("activeFilterChips", () => {
  it("sinh chip co nhan tieng Viet cho tung gia tri", () => {
    const chips = activeFilterChips({ type: "FULL_TIME", workMode: ["REMOTE"], q: "react" });
    expect(chips).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ paramKey: "type", value: "FULL_TIME", label: "Toàn thời gian" }),
        expect.objectContaining({ paramKey: "workMode", value: "REMOTE", label: "Remote" }),
        expect.objectContaining({ paramKey: "q", value: "react", label: expect.stringContaining("react") }),
      ]),
    );
  });
});

describe("hrefWithout / hrefWithSort", () => {
  it("hrefWithout bo dung mot gia tri trong mang, giu phan con lai", () => {
    const href = hrefWithout({ type: ["FULL_TIME", "PART_TIME"], q: "react" }, "type", "FULL_TIME");
    expect(href).toContain("type=PART_TIME");
    expect(href).not.toContain("type=FULL_TIME");
    expect(href).toContain("q=react");
    expect(href.startsWith("/jobs?")).toBe(true);
  });
  it("hrefWithSort dat lai sort", () => {
    const href = hrefWithSort({ q: "react", sort: "newest" }, "salary");
    expect(href).toContain("sort=salary");
    expect(href).not.toContain("sort=newest");
    expect(href).toContain("q=react");
  });
});
```

- [ ] **Step 2: Chạy test để xác nhận fail**

Run: `npm test -- search-params`
Expected: FAIL (module chưa tồn tại).

- [ ] **Step 3: Tạo `lib/jobs/search-params.ts`**

```ts
import {
  EMPLOYMENT_TYPES, EMPLOYMENT_TYPE_LABELS,
  EXPERIENCE_LEVELS, EXPERIENCE_LEVEL_LABELS,
  WORK_MODES, WORK_MODE_LABELS,
} from "./job-fields";
import { JOB_CATEGORIES, JOB_CATEGORY_LABELS, isJobCategory } from "./job-categories";
import { LOCATION_OPTIONS } from "./locations";
import { SALARY_FILTER_STEPS } from "./salary";
import type { JobFilterInput } from "./job-sql";
import type { SortMode } from "./search-query";

export type RawParams = Record<string, string | string[] | undefined>;
export type ParsedSearch = { filter: JobFilterInput; sort?: SortMode };
export type Chip = { paramKey: string; value: string; label: string };

const SORTS: SortMode[] = ["relevance", "newest", "salary"];
const LOCATION_VALUES = LOCATION_OPTIONS.map((o) => o.value);
const POSTED_DAYS = [1, 7, 30];

function asList(v: string | string[] | undefined): string[] {
  if (v == null) return [];
  return (Array.isArray(v) ? v : [v]).map((s) => s.trim()).filter(Boolean);
}
function keepIn(v: string | string[] | undefined, allowed: readonly string[]): string[] {
  return asList(v).filter((s) => allowed.includes(s));
}
function num(v: string | string[] | undefined): number | undefined {
  const s = Array.isArray(v) ? v[0] : v;
  if (s == null || s.trim() === "") return undefined;
  const n = Number(s);
  return Number.isFinite(n) ? n : undefined;
}

export function parseJobSearchParams(raw: RawParams): ParsedSearch {
  const term = (Array.isArray(raw.q) ? raw.q[0] : raw.q)?.trim() || undefined;
  const employmentType = keepIn(raw.type, EMPLOYMENT_TYPES);
  const experienceLevel = keepIn(raw.level, EXPERIENCE_LEVELS);
  const workMode = keepIn(raw.workMode, WORK_MODES);
  const location = keepIn(raw.location, LOCATION_VALUES);
  const categoryRaw = Array.isArray(raw.category) ? raw.category[0] : raw.category;
  const category = isJobCategory(categoryRaw) ? categoryRaw : undefined;

  const steps = SALARY_FILTER_STEPS as readonly number[];
  const minN = num(raw.salaryMin);
  const maxN = num(raw.salaryMax);
  const salaryMinMillions = minN != null && steps.includes(minN) ? minN : undefined;
  const salaryMaxMillions = maxN != null && steps.includes(maxN) ? maxN : undefined;
  const postedN = num(raw.posted);
  const postedWithinDays = postedN != null && POSTED_DAYS.includes(postedN) ? postedN : undefined;

  const sortRaw = Array.isArray(raw.sort) ? raw.sort[0] : raw.sort;
  const sort = SORTS.includes(sortRaw as SortMode) ? (sortRaw as SortMode) : undefined;

  const filter: JobFilterInput = {
    term,
    ...(employmentType.length ? { employmentType } : {}),
    ...(experienceLevel.length ? { experienceLevel } : {}),
    ...(workMode.length ? { workMode } : {}),
    ...(location.length ? { location } : {}),
    ...(category ? { category } : {}),
    ...(salaryMinMillions != null ? { salaryMinMillions } : {}),
    ...(salaryMaxMillions != null ? { salaryMaxMillions } : {}),
    ...(postedWithinDays != null ? { postedWithinDays } : {}),
  };
  return { filter, sort };
}

export function activeFilterChips(raw: RawParams): Chip[] {
  const chips: Chip[] = [];
  const term = (Array.isArray(raw.q) ? raw.q[0] : raw.q)?.trim();
  if (term) chips.push({ paramKey: "q", value: term, label: `Từ khoá: ${term}` });
  for (const t of keepIn(raw.type, EMPLOYMENT_TYPES))
    chips.push({ paramKey: "type", value: t, label: EMPLOYMENT_TYPE_LABELS[t as keyof typeof EMPLOYMENT_TYPE_LABELS] });
  for (const l of keepIn(raw.level, EXPERIENCE_LEVELS))
    chips.push({ paramKey: "level", value: l, label: EXPERIENCE_LEVEL_LABELS[l as keyof typeof EXPERIENCE_LEVEL_LABELS] });
  for (const w of keepIn(raw.workMode, WORK_MODES))
    chips.push({ paramKey: "workMode", value: w, label: WORK_MODE_LABELS[w as keyof typeof WORK_MODE_LABELS] });
  for (const loc of keepIn(raw.location, LOCATION_VALUES)) {
    const opt = LOCATION_OPTIONS.find((o) => o.value === loc);
    chips.push({ paramKey: "location", value: loc, label: opt?.label ?? loc });
  }
  const categoryRaw = Array.isArray(raw.category) ? raw.category[0] : raw.category;
  if (isJobCategory(categoryRaw)) chips.push({ paramKey: "category", value: categoryRaw, label: JOB_CATEGORY_LABELS[categoryRaw] });
  const steps = SALARY_FILTER_STEPS as readonly number[];
  const minN = num(raw.salaryMin);
  if (minN != null && steps.includes(minN)) chips.push({ paramKey: "salaryMin", value: String(minN), label: `Từ ${minN} triệu` });
  const maxN = num(raw.salaryMax);
  if (maxN != null && steps.includes(maxN)) chips.push({ paramKey: "salaryMax", value: String(maxN), label: `Tới ${maxN} triệu` });
  const postedN = num(raw.posted);
  if (postedN != null && POSTED_DAYS.includes(postedN)) {
    const lbl = postedN === 1 ? "24 giờ qua" : `${postedN} ngày qua`;
    chips.push({ paramKey: "posted", value: String(postedN), label: lbl });
  }
  return chips;
}

// Dựng URLSearchParams từ raw (chỉ các khoá filter + sort), bỏ undefined.
function toSearchParams(raw: RawParams): URLSearchParams {
  const sp = new URLSearchParams();
  const keys = ["q", "type", "level", "workMode", "location", "category", "salaryMin", "salaryMax", "posted", "sort"];
  for (const k of keys) {
    const v = raw[k];
    if (v == null) continue;
    for (const item of Array.isArray(v) ? v : [v]) if (item.trim()) sp.append(k, item);
  }
  return sp;
}

export function hrefWithout(raw: RawParams, paramKey: string, value: string): string {
  const sp = toSearchParams(raw);
  const kept = sp.getAll(paramKey).filter((x) => x !== value);
  sp.delete(paramKey);
  for (const x of kept) sp.append(paramKey, x);
  const qs = sp.toString();
  return qs ? `/jobs?${qs}` : "/jobs";
}

export function hrefWithSort(raw: RawParams, sort: SortMode): string {
  const sp = toSearchParams(raw);
  sp.delete("sort");
  sp.set("sort", sort);
  return `/jobs?${sp.toString()}`;
}
```

- [ ] **Step 4: Xác nhận `job-categories` xuất `JOB_CATEGORY_LABELS` + `isJobCategory`**

Run: `npm test -- search-params` (nếu import sai tên, sửa import theo tên thật trong `lib/jobs/job-categories.ts`)
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/jobs/search-params.ts lib/jobs/__tests__/search-params.test.ts
git commit -m "feat(jobs): parse/validate searchParams + helper chip & sort URL"
```

---

### Task 7: `JobFilters.tsx` — checkbox groups + khoảng lương + ngày đăng

**Files:**
- Modify: `components/jobs/JobFilters.tsx`

**Interfaces:**
- Consumes: `FacetCounts` (search.ts), `WORK_MODES`/`WORK_MODE_LABELS` (job-fields), `LOCATION_OPTIONS`, `SALARY_FILTER_STEPS`, `JOB_CATEGORIES`.
- Produces: form GET với các `name` trùng cho multi-select (`type`, `level`, `workMode`, `location`), `salaryMin`/`salaryMax`, `posted`.

- [ ] **Step 1: Viết lại `components/jobs/JobFilters.tsx`**

```tsx
import {
  EMPLOYMENT_TYPES, EMPLOYMENT_TYPE_LABELS,
  EXPERIENCE_LEVELS, EXPERIENCE_LEVEL_LABELS,
  WORK_MODES, WORK_MODE_LABELS,
} from "@/lib/jobs/job-fields";
import { SALARY_FILTER_STEPS } from "@/lib/jobs/salary";
import { JOB_CATEGORIES } from "@/lib/jobs/job-categories";
import type { FacetCounts } from "@/lib/jobs/search";
import { LOCATION_OPTIONS } from "@/lib/jobs/locations";

type Defaults = {
  q?: string;
  type?: string[];
  level?: string[];
  workMode?: string[];
  location?: string[];
  category?: string;
  salaryMin?: string;
  salaryMax?: string;
  posted?: string;
};

const POSTED_OPTIONS = [
  { value: "", label: "Mọi lúc" },
  { value: "1", label: "24 giờ qua" },
  { value: "7", label: "7 ngày qua" },
  { value: "30", label: "30 ngày qua" },
];

function CheckGroup({
  legend, name, options, selected, counts,
}: {
  legend: string;
  name: string;
  options: { value: string; label: string }[];
  selected: string[];
  counts?: Record<string, number>;
}) {
  return (
    <fieldset className="space-y-1.5">
      <legend className="mb-1 text-xs font-semibold uppercase text-muted-foreground">{legend}</legend>
      {options.map((o) => {
        const count = counts?.[o.value];
        const disabled = counts != null && !count;
        return (
          <label key={o.value} className="flex items-center gap-2 text-sm text-foreground has-[:disabled]:opacity-40">
            <input type="checkbox" name={name} value={o.value} defaultChecked={selected.includes(o.value)} disabled={disabled} className="h-4 w-4 rounded border-input" />
            <span>{o.label}{count != null ? ` (${count})` : ""}</span>
          </label>
        );
      })}
    </fieldset>
  );
}

export default function JobFilters({ defaults, facets }: { defaults: Defaults; facets?: FacetCounts }) {
  const sel = "w-full rounded-md border border-input bg-background px-3 py-2 text-sm";
  return (
    <form method="get" className="space-y-4 rounded-2xl border border-border bg-card p-4">
      <input type="text" name="q" defaultValue={defaults.q ?? ""} placeholder="Từ khóa..." className={sel} />

      <div>
        <label htmlFor="jf-category" className="mb-1 block text-xs font-semibold uppercase text-muted-foreground">Ngành</label>
        <select id="jf-category" name="category" defaultValue={defaults.category ?? ""} className={sel}>
          <option value="">Mọi ngành</option>
          {JOB_CATEGORIES.map((c) => {
            const count = facets?.category?.[c.slug];
            return (
              <option key={c.slug} value={c.slug} disabled={facets != null && !count}>
                {c.label}{count != null ? ` (${count})` : ""}
              </option>
            );
          })}
        </select>
      </div>

      <CheckGroup legend="Loại hình" name="type"
        options={EMPLOYMENT_TYPES.map((t) => ({ value: t, label: EMPLOYMENT_TYPE_LABELS[t] }))}
        selected={defaults.type ?? []} counts={facets?.employmentType} />

      <CheckGroup legend="Cấp bậc" name="level"
        options={EXPERIENCE_LEVELS.map((l) => ({ value: l, label: EXPERIENCE_LEVEL_LABELS[l] }))}
        selected={defaults.level ?? []} counts={facets?.experienceLevel} />

      <CheckGroup legend="Hình thức làm việc" name="workMode"
        options={WORK_MODES.map((w) => ({ value: w, label: WORK_MODE_LABELS[w] }))}
        selected={defaults.workMode ?? []} counts={facets?.workMode} />

      <CheckGroup legend="Địa điểm" name="location"
        options={LOCATION_OPTIONS}
        selected={defaults.location ?? []} counts={facets?.location} />

      <div>
        <span className="mb-1 block text-xs font-semibold uppercase text-muted-foreground">Mức lương (triệu)</span>
        <div className="flex items-center gap-2">
          <select name="salaryMin" defaultValue={defaults.salaryMin ?? ""} className={sel} aria-label="Lương từ">
            <option value="">Từ</option>
            {SALARY_FILTER_STEPS.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <span className="text-muted-foreground">–</span>
          <select name="salaryMax" defaultValue={defaults.salaryMax ?? ""} className={sel} aria-label="Lương tới">
            <option value="">Tới</option>
            {SALARY_FILTER_STEPS.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
      </div>

      <div>
        <label htmlFor="jf-posted" className="mb-1 block text-xs font-semibold uppercase text-muted-foreground">Ngày đăng</label>
        <select id="jf-posted" name="posted" defaultValue={defaults.posted ?? ""} className={sel}>
          {POSTED_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </div>

      <button type="submit" className="w-full rounded-md bg-brand-gradient px-4 py-2 text-sm font-medium text-white">
        Áp dụng bộ lọc
      </button>
    </form>
  );
}
```

- [ ] **Step 2: Kiểm biên dịch**

Run: `npx tsc --noEmit`
Expected: không lỗi trong `JobFilters.tsx` (lỗi ở `page.tsx` sẽ sửa ở Task 9).

- [ ] **Step 3: Commit**

```bash
git add components/jobs/JobFilters.tsx
git commit -m "feat(jobs): JobFilters multi-select + khoang luong + ngay dang"
```

---

### Task 8: `ActiveFilters.tsx` + `SortBar.tsx`

**Files:**
- Create: `components/jobs/ActiveFilters.tsx`
- Create: `components/jobs/SortBar.tsx`

**Interfaces:**
- Consumes: `activeFilterChips`, `hrefWithout`, `hrefWithSort`, `RawParams` (search-params.ts).
- Produces: 2 server component nhận prop `raw: RawParams` (+ `SortBar` nhận `current?: SortMode`, `hasTerm: boolean`).

- [ ] **Step 1: Tạo `components/jobs/ActiveFilters.tsx`**

```tsx
import Link from "next/link";
import { X } from "lucide-react";
import { activeFilterChips, hrefWithout, type RawParams } from "@/lib/jobs/search-params";

export default function ActiveFilters({ raw }: { raw: RawParams }) {
  const chips = activeFilterChips(raw);
  if (chips.length === 0) return null;
  return (
    <div className="mb-4 flex flex-wrap items-center gap-2">
      {chips.map((c) => (
        <Link
          key={`${c.paramKey}:${c.value}`}
          href={hrefWithout(raw, c.paramKey, c.value)}
          className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-3 py-1 text-xs text-foreground hover:bg-muted"
        >
          {c.label}
          <X className="h-3 w-3" aria-label={`Bỏ lọc ${c.label}`} />
        </Link>
      ))}
      <Link href="/jobs" className="text-xs text-primary hover:underline">Xoá tất cả</Link>
    </div>
  );
}
```

- [ ] **Step 2: Tạo `components/jobs/SortBar.tsx`**

```tsx
import Link from "next/link";
import { hrefWithSort, type RawParams } from "@/lib/jobs/search-params";
import type { SortMode } from "@/lib/jobs/search-query";

const OPTIONS: { value: SortMode; label: string }[] = [
  { value: "relevance", label: "Liên quan" },
  { value: "newest", label: "Mới nhất" },
  { value: "salary", label: "Lương cao" },
];

export default function SortBar({ raw, current, hasTerm }: { raw: RawParams; current: SortMode; hasTerm: boolean }) {
  return (
    <div className="mb-3 flex items-center gap-2 text-sm">
      <span className="text-muted-foreground">Sắp xếp:</span>
      {OPTIONS.filter((o) => o.value !== "relevance" || hasTerm).map((o) => (
        <Link
          key={o.value}
          href={hrefWithSort(raw, o.value)}
          aria-current={o.value === current ? "true" : undefined}
          className={o.value === current ? "font-semibold text-primary" : "text-foreground hover:underline"}
        >
          {o.label}
        </Link>
      ))}
    </div>
  );
}
```

- [ ] **Step 3: Kiểm biên dịch**

Run: `npx tsc --noEmit`
Expected: không lỗi trong 2 file này.

- [ ] **Step 4: Commit**

```bash
git add components/jobs/ActiveFilters.tsx components/jobs/SortBar.tsx
git commit -m "feat(jobs): chip bo loc dang ap + thanh sap xep"
```

---

### Task 9: Nối `app/jobs/page.tsx`

**Files:**
- Modify: `app/jobs/page.tsx`

**Interfaces:**
- Consumes: `parseJobSearchParams` (Task 6), `resolveSort` (Task 4), `ActiveFilters`/`SortBar` (Task 8), `JobFilters` mới (Task 7), `searchJobs`/`jobFacets` (Task 5).

- [ ] **Step 1: Viết lại `app/jobs/page.tsx`**

```tsx
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Search } from "lucide-react";
import prisma from "@/lib/db/prisma";
import Navbar from "@/components/Navbar";
import JobFilters from "@/components/jobs/JobFilters";
import JobsBrowser from "@/components/jobs/JobsBrowser";
import ActiveFilters from "@/components/jobs/ActiveFilters";
import SortBar from "@/components/jobs/SortBar";
import { criteriaFromFilter } from "@/lib/jobs/alerts";
import SaveAlertButton from "@/components/jobs/SaveAlertButton";
import { searchJobs, jobFacets } from "@/lib/jobs/search";
import { parseJobSearchParams, type RawParams } from "@/lib/jobs/search-params";
import { resolveSort } from "@/lib/jobs/search-query";
import type { JobCardData } from "@/components/JobCard";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonVariants } from "@/components/ui/button";

export default async function JobsPage({
  searchParams,
}: {
  searchParams: Promise<RawParams>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const raw = await searchParams;
  const { filter, sort } = parseJobSearchParams(raw);
  const effectiveSort = resolveSort({ term: filter.term, sort });
  const hasTerm = !!filter.term;

  const [{ items: jobs, nextCursor }, facets] = await Promise.all([
    searchJobs({ ...filter, sort: effectiveSort, limit: 20 }),
    jobFacets(filter),
  ]);

  const isCandidate = session.user.role === "CANDIDATE";
  const savedJobIds = isCandidate
    ? (await prisma.savedJob.findMany({ where: { userId: session.user.id }, select: { jobId: true } })).map((s) => s.jobId)
    : [];

  const firstOf = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const hasAnyFilter = Object.keys(filter).some((k) => k !== "term") || hasTerm;

  return (
    <div className="flex min-h-full flex-col bg-muted/20">
      <Navbar />
      <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6">
        <h1 className="mb-4 text-2xl font-bold text-foreground">Tin tuyển dụng</h1>
        {isCandidate && (
          <div className="mb-4 flex flex-wrap items-center gap-4 text-sm">
            <Link href="/jobs/saved" className="text-primary hover:underline">Tin đã lưu</Link>
            <Link href="/jobs/recommendations" className="text-primary hover:underline">Gợi ý việc cho tôi</Link>
            <Link href="/jobs/alerts" className="text-primary hover:underline">Thông báo đã lưu</Link>
            <SaveAlertButton
              criteria={criteriaFromFilter({
                term: filter.term,
                employmentType: firstOf(filter.employmentType) as never,
                experienceLevel: firstOf(filter.experienceLevel) as never,
                salaryMillions: filter.salaryMinMillions ?? null,
                category: filter.category as never,
              })}
            />
          </div>
        )}
        <div className="grid gap-4 lg:grid-cols-[minmax(0,16rem)_1fr]">
          <aside className="lg:sticky lg:top-20 lg:self-start">
            <JobFilters
              defaults={{
                q: filter.term,
                type: (filter.employmentType as string[]) ?? [],
                level: (filter.experienceLevel as string[]) ?? [],
                workMode: (filter.workMode as string[]) ?? [],
                location: (filter.location as string[]) ?? [],
                category: filter.category,
                salaryMin: filter.salaryMinMillions != null ? String(filter.salaryMinMillions) : "",
                salaryMax: filter.salaryMaxMillions != null ? String(filter.salaryMaxMillions) : "",
                posted: filter.postedWithinDays != null ? String(filter.postedWithinDays) : "",
              }}
              facets={facets}
            />
          </aside>
          <div>
            <ActiveFilters raw={raw} />
            <SortBar raw={raw} current={effectiveSort} hasTerm={hasTerm} />
            {jobs.length === 0 ? (
              <EmptyState
                icon={<Search className="h-10 w-10" />}
                title="Không tìm thấy tin nào"
                description="Thử thay đổi từ khoá hoặc xoá bộ lọc."
                action={
                  hasAnyFilter ? (
                    <Link href="/jobs" className={buttonVariants({ variant: "outline", size: "sm" })}>Xoá bộ lọc</Link>
                  ) : undefined
                }
              />
            ) : (
              <JobsBrowser
                jobs={jobs as JobCardData[]}
                initialCursor={nextCursor}
                searchInput={{ ...filter, sort: effectiveSort, limit: 20 }}
                savedJobIds={savedJobIds}
                isCandidate={isCandidate}
              />
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
```

Lưu ý: `criteriaFromFilter` giữ shape đơn-giá-trị (Task spec §9) — lấy phần tử đầu của mảng làm đại diện cho alert; `salaryMillions` dùng `salaryMinMillions`. Nếu `criteriaFromFilter` báo kiểu, ép qua `as never` như trên (đúng theo cách page cũ truyền union hẹp).

- [ ] **Step 2: Kiểm biên dịch + toàn bộ test**

Run: `npx tsc --noEmit` rồi `npm test`
Expected: tsc không lỗi; toàn bộ test PASS (các test search cũ đã cập nhật ở Task 2-6).

- [ ] **Step 3: Chạy thử thủ công (smoke)**

Run: `npm run dev`, mở `/jobs`, thử: tick nhiều Loại hình + Hình thức làm việc, đặt khoảng lương, đổi Sắp xếp, bấm chip ✕, "Xoá tất cả". Xác nhận URL phản ánh bộ lọc và kết quả đổi theo.
Expected: lọc/sort/chip hoạt động; "Xem thêm" vẫn tải trang kế đúng theo sort.

- [ ] **Step 4: Commit**

```bash
git add app/jobs/page.tsx
git commit -m "feat(jobs): noi trang /jobs vao bo loc nang cao + chip + sort"
```

---

### Task 10: `workMode` trong form đăng/sửa tin + Trợ lý JD

**Files:**
- Modify: `app/jobs/new/page.tsx` (hoặc form con của nó — tìm `NewJobForm`)
- Modify: nơi xử lý submit tạo/sửa tin (server action/route tạo `JobDescription`)
- Modify (nếu có map được): schema Zod của Trợ lý JD AI

**Interfaces:**
- Consumes: `WORK_MODES`, `WORK_MODE_LABELS` (job-fields).
- Produces: `JobDescription.workMode` được ghi từ form (null nếu để trống).

- [ ] **Step 1: Tìm form + chỗ lưu**

Run: `grep -rn "experienceLevel" app/jobs/new components lib --include=*.tsx --include=*.ts`
Mục tiêu: xác định component form (select `experienceLevel`) và server action/route đang `prisma.jobDescription.create`/`update`.

- [ ] **Step 2: Thêm select `workMode` vào form**

Cạnh select `experienceLevel`, thêm (khớp style sẵn có, có `htmlFor`/`id` theo chuẩn a11y của dự án):
```tsx
<label htmlFor="workMode">Hình thức làm việc</label>
<select id="workMode" name="workMode" defaultValue={defaultValues?.workMode ?? ""}>
  <option value="">— Không rõ —</option>
  {WORK_MODES.map((w) => <option key={w} value={w}>{WORK_MODE_LABELS[w]}</option>)}
</select>
```

- [ ] **Step 3: Nhận + validate workMode khi lưu**

Trong schema Zod của form submit, thêm:
```ts
workMode: z.enum(["ONSITE", "REMOTE", "HYBRID"]).nullish(),
```
Và map vào `data` khi `create`/`update`: `workMode: parsed.workMode || null`.

- [ ] **Step 4: (Nếu Trợ lý JD suy ra được) map workMode**

Nếu schema sinh JD của `ai-jd-assistant` có trường tương ứng (ví dụ remote), map sang `workMode`; nếu không, bỏ qua — KHÔNG ép.

- [ ] **Step 5: Kiểm biên dịch + test + smoke**

Run: `npx tsc --noEmit`, `npm test`, rồi `npm run dev` → tạo tin mới chọn Remote → mở `/jobs`, lọc Hình thức = Remote → tin xuất hiện.
Expected: tin lưu đúng workMode và lọt bộ lọc.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat(jobs): chon workMode khi dang/sua tin"
```

---

## Self-Review

- **Spec coverage:** §1 schema→Task1; §2 filter builder→Task2; §3 sort/cursor→Task3-4; §4 facets→Task5; §5 JobFilters→Task7; §6 ActiveFilters/sort→Task8 (+helper Task6); §7 page+JobsBrowser→Task9; §8 form+JD→Task10; §9 alert giữ nguyên→Task9 Step1 note; §10 test→rải TDD từng task. JSON-LD remote (§8 tuỳ chọn) CỐ Ý bỏ khỏi plan để tránh phình scope — ghi nhận là backlog.
- **Placeholder scan:** mọi step có code/câu lệnh thật; chỗ "nếu tsc báo thiếu" là nhánh điều kiện cụ thể, không phải TODO.
- **Type consistency:** `JobFilterInput` (Task2) dùng xuyên suốt; `FacetExclude`=`FacetDimension` (Task2/5); `SortMode`/`resolveSort`/`cursorModeFor` (Task4) dùng ở Task5/8/9; `nextCursorFrom({cursorMode})` (Task3) gọi ở Task5; `RawParams`/`parseJobSearchParams` (Task6) dùng ở Task8/9.
