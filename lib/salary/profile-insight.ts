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
