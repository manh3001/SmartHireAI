import { describe, it, expect } from "vitest";
import { jobToFormValues, parseJobForm, type JobFormValues } from "../job-form";

const job = {
  title: "Backend Developer",
  company: "ACME",
  location: null,
  employmentType: "FULL_TIME" as const,
  category: "it",
  experienceLevel: "MID" as const,
  workMode: null,
  skills: "Node, SQL",
  salaryMin: 15_250_000,
  salaryMax: 33_333_333,
  salaryNegotiable: true,
  rawText: "Mô tả",
};

function toFormData(values: JobFormValues) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(values)) {
    if (typeof v === "string") fd.set(k, v);
    else if (v) fd.set(k, "1");
  }
  return fd;
}

describe("job form", () => {
  it("saving an untouched form keeps every value, including unrounded salaries", () => {
    const parsed = parseJobForm(toFormData(jobToFormValues(job)));
    expect(parsed.success && parsed.data).toEqual({ ...job, location: "" });
  });

  it("reports a missing title", () => {
    const parsed = parseJobForm(toFormData({ ...jobToFormValues(job), title: "  " }));
    expect(parsed.error?.issues[0].message).toBe("Vui lòng nhập tiêu đề");
  });
});
