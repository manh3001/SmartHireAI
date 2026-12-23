import type { ReactNode } from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import {
  EMPLOYMENT_TYPE_LABELS,
  EXPERIENCE_LEVEL_LABELS,
  WORK_MODE_LABELS,
  type EmploymentType,
  type ExperienceLevel,
  type WorkMode,
} from "@/lib/jobs/job-fields";
import { formatSalary } from "@/lib/jobs/salary";
import { computeSkillMatch, parseSkillList } from "@/lib/skills/match";

export type CompareJob = {
  id: string;
  title: string;
  company: string;
  location: string | null;
  workMode: WorkMode | null;
  employmentType: EmploymentType | null;
  experienceLevel: ExperienceLevel | null;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryNegotiable: boolean;
  skills: string;
  note: string;
};

function Skills({ skills, cvSkills }: { skills: string; cvSkills: string[] }) {
  const match = computeSkillMatch(cvSkills, parseSkillList(skills));
  if (match.total === 0) return null;
  return (
    <>
      {cvSkills.length > 0 && (
        <p className="mb-1 text-muted-foreground">
          Khớp {match.matched.length}/{match.total} kỹ năng
        </p>
      )}
      <ul className="flex flex-col gap-1">
        {match.matched.map((skill) => (
          <li key={skill} className="flex items-start gap-1">
            <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <span>
              {skill}
              <span className="sr-only"> (có trong CV)</span>
            </span>
          </li>
        ))}
        {match.missing.map((skill) => (
          <li key={skill} className={cvSkills.length > 0 ? "pl-5" : undefined}>
            {skill}
          </li>
        ))}
      </ul>
    </>
  );
}

export default function JobCompareTable({ jobs, cvSkills }: { jobs: CompareJob[]; cvSkills: string[] }) {
  const rows: { label: string; cell: (job: CompareJob) => ReactNode; empty?: string }[] = [
    { label: "Công ty", cell: (j) => j.company },
    { label: "Lương", cell: (j) => formatSalary(j.salaryMin, j.salaryMax, j.salaryNegotiable) },
    { label: "Địa điểm", cell: (j) => j.location },
    { label: "Hình thức", cell: (j) => j.workMode && WORK_MODE_LABELS[j.workMode] },
    { label: "Loại hình", cell: (j) => j.employmentType && EMPLOYMENT_TYPE_LABELS[j.employmentType] },
    { label: "Cấp bậc", cell: (j) => j.experienceLevel && EXPERIENCE_LEVEL_LABELS[j.experienceLevel] },
    {
      label: "Kỹ năng",
      cell: (j) => parseSkillList(j.skills).length > 0 && <Skills skills={j.skills} cvSkills={cvSkills} />,
    },
    {
      label: "Ghi chú của bạn",
      cell: (j) => j.note && <span className="break-words whitespace-pre-wrap">{j.note}</span>,
      empty: "Chưa có",
    },
  ];
  const rowHeader =
    "sticky left-0 z-10 w-24 min-w-24 border-r border-border bg-card px-3 py-3 text-left font-medium text-muted-foreground sm:w-36";

  return (
    <div
      role="region"
      aria-label="Bảng so sánh tin đã lưu"
      tabIndex={0}
      // "relative" keeps the absolutely positioned sr-only text inside the scroll area.
      className="relative overflow-x-auto rounded-xl border border-border bg-card outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <table className="w-full table-fixed text-sm" style={{ minWidth: `${6 + jobs.length * 11}rem` }}>
        <thead>
          <tr className="border-b border-border align-top">
            <th scope="col" className={rowHeader}>
              Tin
            </th>
            {jobs.map((job) => (
              <th key={job.id} scope="col" className="px-3 py-3 text-left font-semibold break-words">
                <Link href={`/jobs/${job.id}`} className="text-primary hover:underline">
                  {job.title || "(chưa có tiêu đề)"}
                </Link>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ label, cell, empty = "Không ghi" }) => (
            <tr key={label} className="border-b border-border align-top last:border-0">
              <th scope="row" className={rowHeader}>
                {label}
              </th>
              {jobs.map((job) => (
                <td key={job.id} className="px-3 py-3 break-words text-foreground">
                  {cell(job) || <span className="text-muted-foreground">{empty}</span>}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
