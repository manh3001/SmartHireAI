import { describe, it, expect } from "vitest";
import { makePush, appendFilters } from "../job-sql";

describe("appendFilters", () => {
  it("luon co isPublic; khong term/filter -> chi 1 clause", () => {
    const params: unknown[] = [];
    const { clauses, nqRef } = appendFilters({}, makePush(params));
    expect(clauses).toEqual([`"isPublic" = true`]);
    expect(nqRef).toBeNull();
    expect(params).toEqual([]);
  });

  it("term -> them clause search voi param, va nqRef", () => {
    const params: unknown[] = [];
    const { clauses, nqRef } = appendFilters({ term: "react" }, makePush(params));
    expect(params).toEqual(["react"]);
    expect(nqRef).toBe("immutable_unaccent(lower($1))");
    expect(clauses.some((c) => c.includes("ILIKE") && c.includes("<%"))).toBe(true);
  });

  it("moi filter qua param, enum co cast", () => {
    const params: unknown[] = [];
    const { clauses } = appendFilters(
      { employmentType: "FULL_TIME", experienceLevel: "SENIOR", category: "it", salaryMinMillions: 15 },
      makePush(params),
    );
    expect(clauses).toContain(`"employmentType" = ANY($1::"EmploymentType"[])`);
    expect(clauses).toContain(`"experienceLevel" = ANY($2::"ExperienceLevel"[])`);
    expect(clauses).toContain(`category = $3`);
    expect(params).toEqual([["FULL_TIME"], ["SENIOR"], "it", 15 * 1_000_000]);
  });

  it("exclude bo qua dung chieu do", () => {
    const params: unknown[] = [];
    const { clauses } = appendFilters(
      { employmentType: "FULL_TIME", category: "it" },
      makePush(params),
      "employmentType",
    );
    expect(clauses.some((c) => c.includes(`"employmentType"`))).toBe(false);
    expect(clauses).toContain(`category = $1`);
  });

  it("location -> them clause ILIKE voi param", () => {
    const params: unknown[] = [];
    const { clauses } = appendFilters({ location: ["Hà Nội"] }, makePush(params));
    expect(clauses).toContain(`(location ILIKE '%'||$1||'%')`);
    expect(params).toEqual(["Hà Nội"]);
  });

  it("location rong/khoang trang -> bo qua", () => {
    const params: unknown[] = [];
    const { clauses } = appendFilters({ location: ["   "] }, makePush(params));
    expect(clauses.some((c) => c.includes("location ILIKE"))).toBe(false);
    expect(params).toEqual([]);
  });

  it("location empty array -> bo qua", () => {
    const params: unknown[] = [];
    const { clauses } = appendFilters({ location: [] }, makePush(params));
    expect(clauses.some((c) => c.includes("location ILIKE"))).toBe(false);
    expect(params).toEqual([]);
  });

  it("multi-select employmentType -> = ANY cast mang", () => {
    const params: unknown[] = [];
    const { clauses } = appendFilters(
      { employmentType: ["FULL_TIME", "PART_TIME"] },
      makePush(params),
    );
    expect(clauses).toContain(`"employmentType" = ANY($1::"EmploymentType"[])`);
    expect(params).toEqual([["FULL_TIME", "PART_TIME"]]);
  });

  it("string don van chay (backward-compat) -> = ANY mot phan tu", () => {
    const params: unknown[] = [];
    const { clauses } = appendFilters({ experienceLevel: "SENIOR" }, makePush(params));
    expect(clauses).toContain(`"experienceLevel" = ANY($1::"ExperienceLevel"[])`);
    expect(params).toEqual([["SENIOR"]]);
  });

  it("workMode multi -> = ANY cast WorkMode", () => {
    const params: unknown[] = [];
    const { clauses } = appendFilters({ workMode: ["REMOTE", "HYBRID"] }, makePush(params));
    expect(clauses).toContain(`"workMode" = ANY($1::"WorkMode"[])`);
    expect(params).toEqual([["REMOTE", "HYBRID"]]);
  });

  it("location mang -> OR nhieu ILIKE, moi gia tri mot param", () => {
    const params: unknown[] = [];
    const { clauses } = appendFilters({ location: ["Hà Nội", "Đà Nẵng"] }, makePush(params));
    expect(clauses).toContain(`(location ILIKE '%'||$1||'%' OR location ILIKE '%'||$2||'%')`);
    expect(params).toEqual(["Hà Nội", "Đà Nẵng"]);
  });

  it("khoang luong -> yeu cau co luong + 2 bien COALESCE", () => {
    const params: unknown[] = [];
    const { clauses } = appendFilters({ salaryMinMillions: 15, salaryMaxMillions: 30 }, makePush(params));
    expect(clauses).toContain(`("salaryMin" IS NOT NULL OR "salaryMax" IS NOT NULL)`);
    expect(clauses).toContain(`COALESCE("salaryMax","salaryMin") >= $1`);
    expect(clauses).toContain(`COALESCE("salaryMin","salaryMax") <= $2`);
    expect(params).toEqual([15 * 1_000_000, 30 * 1_000_000]);
  });

  it("chi salaryMin -> chi rang buoc can duoi", () => {
    const params: unknown[] = [];
    const { clauses } = appendFilters({ salaryMinMillions: 20 }, makePush(params));
    expect(clauses).toContain(`COALESCE("salaryMax","salaryMin") >= $1`);
    expect(clauses.some((c) => c.includes("<="))).toBe(false);
    expect(params).toEqual([20 * 1_000_000]);
  });

  it("postedWithinDays -> clause createdAt >= timestamptz param", () => {
    const params: unknown[] = [];
    const { clauses } = appendFilters({ postedWithinDays: 7 }, makePush(params));
    expect(clauses).toContain(`"createdAt" >= $1::timestamptz`);
    expect(typeof params[0]).toBe("string"); // ISO cutoff
  });

  it("exclude workMode bo qua chieu workMode", () => {
    const params: unknown[] = [];
    const { clauses } = appendFilters(
      { workMode: ["REMOTE"], category: "it" },
      makePush(params),
      "workMode",
    );
    expect(clauses.some((c) => c.includes(`"workMode"`))).toBe(false);
    expect(clauses).toContain(`category = $1`);
  });
});
