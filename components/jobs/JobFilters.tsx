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
        selected={defaults.location ?? []} />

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
