import { describe, it, expect } from "vitest";
import { skillNamesFromSnapshot } from "../snapshot";

describe("skillNamesFromSnapshot", () => {
  it("snapshot dung shape -> danh sach name", () => {
    const snap = { skills: [{ name: "React", level: "" }, { name: "Node.js", level: "mid" }] };
    expect(skillNamesFromSnapshot(snap)).toEqual(["React", "Node.js"]);
  });
  it("name rong/khoang trang -> bo; co trim", () => {
    const snap = { skills: [{ name: "  Go  " }, { name: "" }, { name: "   " }] };
    expect(skillNamesFromSnapshot(snap)).toEqual(["Go"]);
  });
  it("thieu skills -> []", () => {
    expect(skillNamesFromSnapshot({ profile: {} })).toEqual([]);
  });
  it("skills khong phai mang -> []", () => {
    expect(skillNamesFromSnapshot({ skills: "React,Node" })).toEqual([]);
  });
  it("phan tu khong co name string -> bo", () => {
    const snap = { skills: [{ level: "x" }, { name: 5 }, null, "React", { name: "Vue.js" }] };
    expect(skillNamesFromSnapshot(snap)).toEqual(["Vue.js"]);
  });
  it("null / chuoi / khong object -> []", () => {
    expect(skillNamesFromSnapshot(null)).toEqual([]);
    expect(skillNamesFromSnapshot("x")).toEqual([]);
    expect(skillNamesFromSnapshot(42)).toEqual([]);
  });
});
