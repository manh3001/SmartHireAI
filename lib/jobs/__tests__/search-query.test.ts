import { describe, it, expect } from "vitest";
import { buildSearchSql, resolveSort, cursorModeFor } from "../search-query";

describe("buildSearchSql", () => {
  it("khong term -> order theo createdAt, LIMIT limit+1, khong OFFSET", () => {
    const { sql, params } = buildSearchSql({ limit: 20 });
    expect(sql).toContain(`"isPublic" = true`);
    expect(sql).toContain(`ORDER BY "createdAt" DESC, id DESC`);
    expect(sql).toMatch(/LIMIT \$\d+$/);
    expect(sql).not.toContain("OFFSET");
    expect(params[params.length - 1]).toBe(21); // limit+1
  });

  it("khong term + cursor keyset -> them dieu kien row-value", () => {
    const { sql } = buildSearchSql({
      limit: 20,
      cursor: { mode: "keyset", createdAt: "2026-01-01T00:00:00.000Z", id: "abc" },
    });
    expect(sql).toContain(`("createdAt", id) < (`);
  });

  it("co term -> order theo word_similarity, co OFFSET", () => {
    const { sql, params } = buildSearchSql({ term: "react", limit: 20, cursor: { mode: "offset", offset: 40 } });
    expect(sql).toContain("word_similarity(");
    expect(sql).toContain("OFFSET");
    expect(params).toContain("react");
    expect(params).toContain(40);
  });

  it("term luon qua param (khong noi suy)", () => {
    const evil = "'; DROP TABLE \"JobDescription\"; --";
    const { sql, params } = buildSearchSql({ term: evil, limit: 20 });
    expect(sql).not.toContain("DROP TABLE");
    expect(params).toContain(evil);
  });

  it("select dung cot camelCase co quote", () => {
    const { sql } = buildSearchSql({ limit: 20 });
    expect(sql).toContain(`"rawText"`);
    expect(sql).toContain(`"salaryNegotiable"`);
    expect(sql).toContain(`FROM "JobDescription"`);
  });

  it("select gom applicationCount qua subquery COUNT Application", () => {
    const { sql } = buildSearchSql({ limit: 20 });
    expect(sql).toContain(`AS "applicationCount"`);
    expect(sql).toContain(`FROM "Application"`);
  });

  it("sort newest tuong minh (co term) -> createdAt, keyset, khong OFFSET", () => {
    const { sql } = buildSearchSql({ term: "react", limit: 20, sort: "newest" });
    expect(sql).toContain(`ORDER BY "createdAt" DESC, id DESC`);
    expect(sql).not.toContain("OFFSET");
  });

  it("sort salary -> order salaryMax NULLS LAST + OFFSET", () => {
    const { sql } = buildSearchSql({ limit: 20, sort: "salary", cursor: { mode: "offset", offset: 20 } });
    expect(sql).toContain(`ORDER BY "salaryMax" DESC NULLS LAST, "createdAt" DESC, id DESC`);
    expect(sql).toContain("OFFSET");
  });

  it("co term, khong sort -> mac dinh relevance", () => {
    const { sql } = buildSearchSql({ term: "react", limit: 20 });
    expect(sql).toContain("word_similarity(");
  });

  it("khong term, xin relevance -> roi ve newest keyset", () => {
    const { sql } = buildSearchSql({ limit: 20, sort: "relevance" });
    expect(sql).toContain(`ORDER BY "createdAt" DESC, id DESC`);
    expect(sql).not.toContain("word_similarity(");
  });
});

describe("resolveSort", () => {
  it("salary giu nguyen", () => expect(resolveSort({ sort: "salary" })).toBe("salary"));
  it("newest giu nguyen", () => expect(resolveSort({ term: "x", sort: "newest" })).toBe("newest"));
  it("co term mac dinh relevance", () => expect(resolveSort({ term: "x" })).toBe("relevance"));
  it("khong term mac dinh newest", () => expect(resolveSort({})).toBe("newest"));
  it("xin relevance nhung khong term -> newest", () => expect(resolveSort({ sort: "relevance" })).toBe("newest"));
});

describe("cursorModeFor", () => {
  it("newest -> keyset", () => expect(cursorModeFor("newest")).toBe("keyset"));
  it("relevance -> offset", () => expect(cursorModeFor("relevance")).toBe("offset"));
  it("salary -> offset", () => expect(cursorModeFor("salary")).toBe("offset"));
});
