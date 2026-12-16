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
