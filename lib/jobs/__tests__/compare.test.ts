import { describe, it, expect } from "vitest";
import { compareHref, parseCompareIds } from "../compare";

describe("comparison URL", () => {
  it("round-trips the picked jobs in order", () => {
    const query = new URL(compareHref(["b", "a"]), "http://localhost").searchParams;
    expect(parseCompareIds(query.get("ids") ?? undefined)).toEqual(["b", "a"]);
  });

  it.each([
    [undefined, []],
    ["", []],
    [" a ,,b", ["a", "b"]],
    ["a,a,b", ["a", "b"]],
    [["a", "b,c"], ["a", "b", "c"]],
    ["a,b,c,d", ["a", "b", "c"]],
  ])("parses %j", (raw, expected) => {
    expect(parseCompareIds(raw)).toEqual(expected);
  });
});
