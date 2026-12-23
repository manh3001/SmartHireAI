import type { EmploymentType, ExperienceLevel, WorkMode } from "./job-fields";
import { parseSalaryInput } from "./salary";
import { jobSchema } from "./schema";

/** Values of the job form, as the inputs hold them. Salaries are in millions of VND. */
export type JobFormValues = {
  title: string;
  company: string;
  location: string;
  employmentType: string;
  category: string;
  experienceLevel: string;
  workMode: string;
  skills: string;
  salaryMin: string;
  salaryMax: string;
  salaryNegotiable: boolean;
  rawText: string;
};

export const EMPTY_JOB_FORM: JobFormValues = {
  title: "",
  company: "",
  location: "",
  employmentType: "",
  category: "",
  experienceLevel: "",
  workMode: "",
  skills: "",
  salaryMin: "",
  salaryMax: "",
  salaryNegotiable: false,
  rawText: "",
};

type EditableJob = {
  title: string;
  company: string;
  location: string | null;
  employmentType: EmploymentType | null;
  category: string | null;
  experienceLevel: ExperienceLevel | null;
  workMode: WorkMode | null;
  skills: string;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryNegotiable: boolean;
  rawText: string;
};

// Not vndToMillions: it rounds, so saving an untouched form would change the salary.
const toMillionsExact = (vnd: number | null) => (vnd == null ? "" : String(vnd / 1_000_000));

export function jobToFormValues(job: EditableJob): JobFormValues {
  return {
    title: job.title,
    company: job.company,
    location: job.location ?? "",
    employmentType: job.employmentType ?? "",
    category: job.category ?? "",
    experienceLevel: job.experienceLevel ?? "",
    workMode: job.workMode ?? "",
    skills: job.skills,
    salaryMin: toMillionsExact(job.salaryMin),
    salaryMax: toMillionsExact(job.salaryMax),
    salaryNegotiable: job.salaryNegotiable,
    rawText: job.rawText,
  };
}

export function parseJobForm(formData: FormData) {
  const text = (name: string) => String(formData.get(name) ?? "").trim();
  return jobSchema.safeParse({
    title: text("title"),
    company: text("company"),
    rawText: text("rawText"),
    location: text("location"),
    skills: text("skills"),
    category: text("category"),
    employmentType: text("employmentType"),
    experienceLevel: text("experienceLevel"),
    workMode: text("workMode"),
    salaryMin: parseSalaryInput(text("salaryMin")),
    salaryMax: parseSalaryInput(text("salaryMax")),
    salaryNegotiable: formData.get("salaryNegotiable") === "1",
  });
}
