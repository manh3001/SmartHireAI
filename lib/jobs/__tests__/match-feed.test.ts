import { describe, it, expect } from "vitest";
import { rankJobMatches, type MatchFeedJob } from "../match-feed";

const cand = ["React", "Node.js", "TypeScript"];
function job(id: string, skills: string, createdAt: string): MatchFeedJob {
  return { id, title: `Job ${id}`, company: `Co ${id}`, skills, createdAt };
}

describe("rankJobMatches", () => {
  const jobs = [
    job("A", "React, Node.js, TypeScript, Docker", "2026-01-03"), // 3/4 = 75
    job("B", "React, Vue", "2026-01-02"), // 1/2 = 50
    job("C", "Go, Rust", "2026-01-01"), // 0/2 = 0
  ];
  it("sap theo % giam, loc total=0 va duoi nguong", () => {
    const r = rankJobMatches(cand, jobs, { minPercent: 40, limit: 5, excludeJobIds: [] });
    expect(r.map((x) => x.id)).toEqual(["A", "B"]);
    expect(r[0].percent).toBe(75);
    expect(r[1].percent).toBe(50);
  });
  it("nguong cao loai bot", () => {
    const r = rankJobMatches(cand, jobs, { minPercent: 60, limit: 5, excludeJobIds: [] });
    expect(r.map((x) => x.id)).toEqual(["A"]);
  });
  it("loai excludeJobIds", () => {
    const r = rankJobMatches(cand, jobs, { minPercent: 40, limit: 5, excludeJobIds: ["A"] });
    expect(r.map((x) => x.id)).toEqual(["B"]);
  });
  it("ton trong limit", () => {
    const r = rankJobMatches(cand, jobs, { minPercent: 40, limit: 1, excludeJobIds: [] });
    expect(r.map((x) => x.id)).toEqual(["A"]);
  });
  it("tie-break: cung % -> createdAt moi hon truoc", () => {
    const tie = [
      job("OLD", "React, Node.js", "2026-01-01"), // 2/2 = 100
      job("NEW", "React, Node.js", "2026-01-05"), // 2/2 = 100
    ];
    const r = rankJobMatches(cand, tie, { minPercent: 40, limit: 5, excludeJobIds: [] });
    expect(r.map((x) => x.id)).toEqual(["NEW", "OLD"]);
  });
  it("ung vien khong ky nang -> []", () => {
    expect(rankJobMatches([], jobs, { minPercent: 40, limit: 5, excludeJobIds: [] })).toEqual([]);
  });
});
