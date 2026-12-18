import { describe, it, expect } from "vitest";
import { inferSalaryTarget, buildProfileSalaryInsight } from "../profile-insight";

const M = 1_000_000;

describe("inferSalaryTarget", () => {
  it("chon mode category + level", () => {
    const r = inferSalaryTarget([
      { category: "it", experienceLevel: "JUNIOR" },
      { category: "it", experienceLevel: "MID" },
      { category: "marketing-sales", experienceLevel: "MID" },
    ]);
    expect(r).toEqual({ category: "it", level: "MID" });
  });
  it("hoa -> theo thu tu hang (it truoc finance; MID truoc SENIOR)", () => {
    const r = inferSalaryTarget([
      { category: "finance", experienceLevel: "SENIOR" },
      { category: "it", experienceLevel: "MID" },
    ]);
    expect(r).toEqual({ category: "it", level: "MID" });
  });
  it("bo gia tri khong hop le", () => {
    const r = inferSalaryTarget([
      { category: "bogus", experienceLevel: "FOO" },
      { category: "design", experienceLevel: null },
    ]);
    expect(r).toEqual({ category: "design", level: null });
  });
  it("rong -> {null,null}", () => {
    expect(inferSalaryTarget([])).toEqual({ category: null, level: null });
  });
});

describe("buildProfileSalaryInsight", () => {
  const rows = [
    { category: "it", experienceLevel: "MID", salaryMin: 10 * M, salaryMax: 20 * M },
    { category: "it", experienceLevel: "MID", salaryMin: 20 * M, salaryMax: 30 * M },
    { category: "it", experienceLevel: "JUNIOR", salaryMin: 8 * M, salaryMax: 12 * M },
    { category: "finance", experienceLevel: "MID", salaryMin: 100 * M, salaryMax: 200 * M },
  ];
  it("category null -> null", () => {
    expect(buildProfileSalaryInsight({ category: null, level: null }, rows)).toBeNull();
  });
  it("ghep median theo nganh + cap, loai nganh khac", () => {
    const r = buildProfileSalaryInsight({ category: "it", level: "MID" }, rows);
    expect(r).not.toBeNull();
    expect(r!.categoryLabel).toBe("Công nghệ thông tin");
    expect(r!.overallMedianMin).toBe(10 * M); // median([10,20,8]) = 10
    expect(r!.overallMedianMax).toBe(20 * M); // median([20,30,12]) = 20
    expect(r!.overallSample).toBe(3);
    expect(r!.levelLabel).toBe("Middle");
    expect(r!.levelMedianMin).toBe(15 * M); // median([10,20]) = 15
    expect(r!.levelMedianMax).toBe(25 * M); // median([20,30]) = 25
    expect(r!.levelSample).toBe(2);
  });
  it("khong co level -> cac truong level null/0", () => {
    const r = buildProfileSalaryInsight({ category: "it", level: null }, rows);
    expect(r!.levelLabel).toBeNull();
    expect(r!.levelSample).toBe(0);
  });
  it("nganh khong co luong -> null", () => {
    const noSal = [{ category: "it", experienceLevel: "MID", salaryMin: null, salaryMax: null }];
    expect(buildProfileSalaryInsight({ category: "it", level: "MID" }, noSal)).toBeNull();
  });
});
