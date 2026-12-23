import { describe, it, expect } from "vitest";
import { serializeJsonLd } from "../json-ld";

describe("serializeJsonLd", () => {
  it("cannot close the script element and still parses to the same data", () => {
    const data = { description: "</script><img src=x onerror=alert(1)><!--" };
    const out = serializeJsonLd(data);
    expect(out).not.toContain("<");
    expect(JSON.parse(out)).toEqual(data);
  });
});
