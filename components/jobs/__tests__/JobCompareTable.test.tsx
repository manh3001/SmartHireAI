import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import JobCompareTable, { type CompareJob } from "../JobCompareTable";

const full: CompareJob = {
  id: "a", title: "Frontend", company: "Acme", location: "Hà Nội", workMode: "HYBRID",
  employmentType: "FULL_TIME", experienceLevel: "MID", salaryMin: 15_000_000, salaryMax: 25_000_000,
  salaryNegotiable: false, skills: "React, Docker", note: "Hỏi về thưởng",
};
const bare: CompareJob = {
  id: "b", title: "Backend", company: "", location: null, workMode: null, employmentType: null,
  experienceLevel: null, salaryMin: null, salaryMax: null, salaryNegotiable: false, skills: "", note: "",
};

describe("JobCompareTable", () => {
  it("shows the details of each job and marks the missing ones", () => {
    const html = renderToStaticMarkup(<JobCompareTable jobs={[full, bare]} cvSkills={["React"]} />);
    for (const text of ["Acme", "15 – 25 triệu", "Hà Nội", "Hybrid", "Toàn thời gian", "Middle", "Hỏi về thưởng"])
      expect(html).toContain(text);
    // Company, salary, location, work mode, type, level and skills of the bare job.
    expect(html.match(/Không ghi/g)).toHaveLength(7);
    expect(html.match(/Chưa có/g)).toHaveLength(1);
  });

  it("ticks only the skills found in the CV", () => {
    const html = renderToStaticMarkup(<JobCompareTable jobs={[full, bare]} cvSkills={["React"]} />);
    expect(html).toContain("Khớp 1/2 kỹ năng");
    expect(html.match(/có trong CV/g)).toHaveLength(1);
  });

  it("does not claim a match score without CV skills", () => {
    const html = renderToStaticMarkup(<JobCompareTable jobs={[full, bare]} cvSkills={[]} />);
    expect(html).toContain("Docker");
    expect(html).not.toContain("Khớp");
  });
});
