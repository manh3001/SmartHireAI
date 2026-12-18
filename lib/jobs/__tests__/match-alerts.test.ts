import { describe, it, expect } from "vitest";
import { selectJobMatchNotifications } from "../match-alerts";
import type { MatchFeedJob } from "../match-feed";

function job(id: string, skills: string, createdAt = "2026-01-01"): MatchFeedJob {
  return { id, title: `Job ${id}`, company: `Co ${id}`, skills, createdAt };
}
const jobs: MatchFeedJob[] = [
  job("X", "React, Node.js"), // vs [React,Node.js] = 100
  job("Y", "React, Go, Rust, Docker"), // = 25
  job("Z", "React, Node.js, TypeScript, Docker"), // vs [React,Node.js] = 50
];

describe("selectJobMatchNotifications", () => {
  it("moi ung vien lay top >= nguong, gop phang", () => {
    const r = selectJobMatchNotifications(
      [{ userId: "u1", skillNames: ["React", "Node.js"], excludeJobIds: [] }],
      jobs,
      { minPercent: 60, perUserLimit: 3 },
    );
    expect(r).toEqual([{ userId: "u1", jobId: "X", title: "Job X", percent: 100 }]);
  });
  it("loai excludeJobIds (applied/da bao)", () => {
    const r = selectJobMatchNotifications(
      [{ userId: "u1", skillNames: ["React", "Node.js"], excludeJobIds: ["X"] }],
      jobs,
      { minPercent: 40, perUserLimit: 3 },
    );
    // X loai; Z=50 >=40 con lai
    expect(r.map((x) => x.jobId)).toEqual(["Z"]);
  });
  it("ton trong perUserLimit", () => {
    const r = selectJobMatchNotifications(
      [{ userId: "u1", skillNames: ["React", "Node.js"], excludeJobIds: [] }],
      jobs,
      { minPercent: 40, perUserLimit: 1 },
    );
    expect(r.map((x) => x.jobId)).toEqual(["X"]); // top 1 theo %
  });
  it("gop nhieu ung vien", () => {
    const r = selectJobMatchNotifications(
      [
        { userId: "u1", skillNames: ["React", "Node.js"], excludeJobIds: [] },
        { userId: "u2", skillNames: ["React", "Node.js"], excludeJobIds: ["X", "Z"] },
      ],
      jobs,
      { minPercent: 60, perUserLimit: 3 },
    );
    expect(r).toEqual([{ userId: "u1", jobId: "X", title: "Job X", percent: 100 }]);
  });
  it("ung vien khong ky nang -> khong gop", () => {
    const r = selectJobMatchNotifications(
      [{ userId: "u1", skillNames: [], excludeJobIds: [] }],
      jobs,
      { minPercent: 60, perUserLimit: 3 },
    );
    expect(r).toEqual([]);
  });
});
