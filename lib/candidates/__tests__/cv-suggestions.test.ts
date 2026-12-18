import { describe, it, expect } from "vitest";
import { cvSuggestions, type CvSignals } from "../cv-suggestions";

const full: CvSignals = {
  cvId: "cv1",
  hasSkills: true,
  hasExperience: true,
  hasEducation: true,
  hasProjects: true,
  hasSummary: true,
};

describe("cvSuggestions", () => {
  it("du het -> []", () => {
    expect(cvSuggestions(full)).toEqual([]);
  });
  it("thieu het -> 5 goi y dung thu tu + href /cv/{id}", () => {
    const r = cvSuggestions({ ...full, cvId: "cvX", hasSkills: false, hasExperience: false, hasEducation: false, hasProjects: false, hasSummary: false });
    expect(r.map((x) => x.key)).toEqual(["skills", "experience", "education", "projects", "summary"]);
    expect(r.every((x) => x.href === "/cv/cvX")).toBe(true);
    expect(r[0].label).toBe("Thêm kỹ năng vào CV");
  });
  it("to hop: chi thieu skills + summary", () => {
    const r = cvSuggestions({ ...full, hasSkills: false, hasSummary: false });
    expect(r.map((x) => x.key)).toEqual(["skills", "summary"]);
  });
  it("href dung cvId truyen vao", () => {
    const r = cvSuggestions({ ...full, cvId: "abc", hasProjects: false });
    expect(r).toEqual([{ key: "projects", label: "Thêm dự án", href: "/cv/abc" }]);
  });
});
