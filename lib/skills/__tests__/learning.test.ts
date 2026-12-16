import { describe, it, expect } from "vitest";
import { learningResourcesFor } from "../learning";

describe("learningResourcesFor", () => {
  it("ky nang curated -> tra list curated (>=1 link)", () => {
    const r = learningResourcesFor("React");
    expect(r.length).toBeGreaterThan(0);
    expect(r.every((x) => x.url.startsWith("http"))).toBe(true);
  });
  it("alias/hoa-thuong trung curated giong nhau", () => {
    expect(learningResourcesFor("ReactJS")).toEqual(learningResourcesFor("React"));
    expect(learningResourcesFor("react.js")).toEqual(learningResourcesFor("React"));
  });
  it("ky nang la -> fallback 2 link tim kiem, chua ten da encode", () => {
    const r = learningResourcesFor("Blah Framework");
    expect(r).toHaveLength(2);
    const google = r.find((x) => x.url.includes("google.com"))!;
    const youtube = r.find((x) => x.url.includes("youtube.com"))!;
    expect(google.url).toContain(encodeURIComponent("Blah Framework"));
    expect(youtube.url).toContain(encodeURIComponent("Blah Framework"));
  });
  it("luon tra mang khong rong", () => {
    expect(learningResourcesFor("zzz").length).toBeGreaterThan(0);
    expect(learningResourcesFor("Python").length).toBeGreaterThan(0);
  });
});
