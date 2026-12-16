import { describe, it, expect } from "vitest";
import { parseSkillList, computeSkillMatch } from "../match";

describe("parseSkillList", () => {
  it("tach theo phay/cham phay/xuong dong/bullet/pipe; trim; bo rong", () => {
    expect(parseSkillList("React, Node.js; TypeScript\n• Docker | Git")).toEqual([
      "React", "Node.js", "TypeScript", "Docker", "Git",
    ]);
    // luu y: canonical label cho alias (vd "node.js" -> "Node.js")? parseSkillList giu nhan goc da trim.
  });
  it("dedup theo key (React vs ReactJS)", () => {
    expect(parseSkillList("React, ReactJS, react.js")).toEqual(["React"]);
  });
  it("chuoi rong -> mang rong", () => {
    expect(parseSkillList("")).toEqual([]);
    expect(parseSkillList("   ")).toEqual([]);
  });
});

describe("computeSkillMatch", () => {
  it("giao/thieu + total + percent lam tron", () => {
    const r = computeSkillMatch(["ReactJS", "node", "git"], ["React", "Node.js", "TypeScript", "Docker"]);
    expect(r.matched).toEqual(["React", "Node.js"]);
    expect(r.missing).toEqual(["TypeScript", "Docker"]);
    expect(r.total).toBe(4);
    expect(r.percent).toBe(50);
  });
  it("JD rong -> total 0, percent 0", () => {
    expect(computeSkillMatch(["React"], [])).toEqual({ matched: [], missing: [], total: 0, percent: 0 });
  });
  it("ung vien rong -> matched rong, missing = toan bo", () => {
    const r = computeSkillMatch([], ["React", "Go"]);
    expect(r.matched).toEqual([]);
    expect(r.missing).toEqual(["React", "Go"]);
    expect(r.percent).toBe(0);
  });
  it("fallback khop khi trung chinh ta ngoai taxonomy", () => {
    const r = computeSkillMatch(["Spring Boot"], ["spring boot", "React"]);
    expect(r.matched).toEqual(["spring boot"]); // nhan hien thi theo JD (first occurrence)
    expect(r.missing).toEqual(["React"]);
  });
  it("JD co trung canonical -> chi tinh 1 lan", () => {
    const r = computeSkillMatch(["react"], ["React", "ReactJS"]);
    expect(r.total).toBe(1);
    expect(r.matched).toEqual(["React"]);
  });
});
