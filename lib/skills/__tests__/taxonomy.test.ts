import { describe, it, expect } from "vitest";
import { normalizeToken, canonicalizeSkill, SKILL_ALIASES } from "../taxonomy";

describe("normalizeToken", () => {
  it("lowercase + trim + gop khoang trang", () => {
    expect(normalizeToken("  React   Native ")).toBe("react native");
  });
  it("bo dau cau o hai ria, giu o giua", () => {
    expect(normalizeToken(".Node.js,")).toBe("node.js");
  });
});

describe("canonicalizeSkill", () => {
  it("alias React quy ve cung key+label", () => {
    const a = canonicalizeSkill("ReactJS");
    const b = canonicalizeSkill("react.js");
    const c = canonicalizeSkill("React");
    expect(a.key).toBe(b.key);
    expect(b.key).toBe(c.key);
    expect(a.label).toBe("React");
  });
  it("js -> JavaScript, ts -> TypeScript", () => {
    expect(canonicalizeSkill("js").label).toBe("JavaScript");
    expect(canonicalizeSkill("TS").label).toBe("TypeScript");
  });
  it("token ngoai taxonomy -> fallback key normalize, label giu nguyen input trim", () => {
    const r = canonicalizeSkill("  Spring   Boot ");
    expect(r.key).toBe("spring boot");
    expect(r.label).toBe("Spring Boot");
  });
  it("hai cach viet token la nhung normalize giong nhau -> cung key", () => {
    expect(canonicalizeSkill("Spring boot").key).toBe(canonicalizeSkill("SPRING  BOOT").key);
  });
  it("SKILL_ALIASES dung khoa da normalize", () => {
    // moi khoa phai bang normalizeToken cua chinh no (tranh khoa chua hoa/khoang thua)
    for (const k of Object.keys(SKILL_ALIASES)) expect(k).toBe(normalizeToken(k));
  });
});
