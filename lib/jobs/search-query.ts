import { SEARCH_EXPR, makePush, appendFilters, type JobFilterInput } from "./job-sql";
import type { SearchCursor } from "./cursor";

export type SortMode = "relevance" | "newest" | "salary";

export type SearchQueryInput = JobFilterInput & {
  cursor?: SearchCursor | null;
  limit: number;
  sort?: SortMode;
};

const COLS =
  `id, title, company, "rawText", "createdAt", location, "employmentType", "experienceLevel", "workMode", skills, "salaryMin", "salaryMax", "salaryNegotiable", category, ` +
  `(SELECT COUNT(*)::int FROM "Application" WHERE "Application"."jobId" = "JobDescription".id) AS "applicationCount"`;

// relevance chỉ hợp lệ khi có từ khoá; nếu không có term mà xin relevance -> newest.
export function resolveSort(input: { term?: string; sort?: SortMode }): SortMode {
  const hasTerm = !!(input.term ?? "").trim();
  if (input.sort === "salary") return "salary";
  if (input.sort === "newest") return "newest";
  if (input.sort === "relevance") return hasTerm ? "relevance" : "newest";
  return hasTerm ? "relevance" : "newest";
}

export function cursorModeFor(sort: SortMode): "keyset" | "offset" {
  return sort === "newest" ? "keyset" : "offset";
}

export function buildSearchSql(input: SearchQueryInput): { sql: string; params: unknown[] } {
  const params: unknown[] = [];
  const push = makePush(params);
  const { clauses, nqRef } = appendFilters(input, push);
  const sort = resolveSort(input);
  const takeP = push(input.limit + 1);

  let orderBy: string;
  let tail: string;

  if (sort === "relevance" && nqRef) {
    orderBy = `ORDER BY word_similarity(${nqRef}, ${SEARCH_EXPR}) DESC, "createdAt" DESC, id DESC`;
    const offset = input.cursor && input.cursor.mode === "offset" ? input.cursor.offset : 0;
    tail = `LIMIT ${takeP} OFFSET ${push(offset)}`;
  } else if (sort === "salary") {
    orderBy = `ORDER BY "salaryMax" DESC NULLS LAST, "createdAt" DESC, id DESC`;
    const offset = input.cursor && input.cursor.mode === "offset" ? input.cursor.offset : 0;
    tail = `LIMIT ${takeP} OFFSET ${push(offset)}`;
  } else {
    // newest (keyset)
    if (input.cursor && input.cursor.mode === "keyset") {
      const ca = push(input.cursor.createdAt);
      const idp = push(input.cursor.id);
      clauses.push(`("createdAt", id) < (${ca}::timestamptz, ${idp})`);
    }
    orderBy = `ORDER BY "createdAt" DESC, id DESC`;
    tail = `LIMIT ${takeP}`;
  }

  const sql = `SELECT ${COLS} FROM "JobDescription" WHERE ${clauses.join(" AND ")} ${orderBy} ${tail}`;
  return { sql, params };
}
