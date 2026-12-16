import { describe, it, expect } from "vitest";
import { pickCvId } from "../pick";

describe("pickCvId", () => {
  it("cv hop le (co trong cvIds) -> tra dung id", () => {
    expect(pickCvId("b", ["a", "b", "c"])).toBe("b");
  });
  it("cv khong trong list -> null", () => {
    expect(pickCvId("z", ["a", "b"])).toBeNull();
  });
  it("undefined / null / rong -> null", () => {
    expect(pickCvId(undefined, ["a"])).toBeNull();
    expect(pickCvId(null, ["a"])).toBeNull();
    expect(pickCvId("", ["a"])).toBeNull();
  });
  it("cvIds rong -> null", () => {
    expect(pickCvId("a", [])).toBeNull();
  });
});
