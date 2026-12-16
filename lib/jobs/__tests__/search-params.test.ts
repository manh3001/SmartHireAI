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
