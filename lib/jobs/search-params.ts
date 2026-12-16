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

// Suppress unused-import warning for JOB_CATEGORIES (used via isJobCategory + JOB_CATEGORY_LABELS).
void JOB_CATEGORIES;
