import prisma from "@/lib/db/prisma";
import { buildSearchSql, resolveSort, cursorModeFor, type SortMode } from "./search-query";
import { buildFacetSql, type FacetDimension } from "./facets";
import { decodeCursor, encodeCursor, nextCursorFrom } from "./cursor";
import type { JobFilterInput } from "./job-sql";
import type { EmploymentType, ExperienceLevel, WorkMode } from "./job-fields";

// enum types khớp JobCardData (JobCard.tsx). $queryRawUnsafe trả string đúng giá trị enum;
// annotation này để TS tương thích khi truyền xuống JobsBrowser.
export type JobRow = {
  id: string; title: string; company: string; rawText: string; createdAt: Date;
  location: string | null; employmentType: EmploymentType | null; experienceLevel: ExperienceLevel | null;
  workMode: WorkMode | null;
  skills: string; salaryMin: number | null; salaryMax: number | null; salaryNegotiable: boolean; category: string | null;
  applicationCount: number;
};

export type FacetCounts = {
  employmentType: Record<string, number>;
  experienceLevel: Record<string, number>;
  category: Record<string, number>;
  workMode: Record<string, number>;
};

export type SearchInput = JobFilterInput & { cursor?: string | null; limit?: number; sort?: SortMode };

export async function searchJobs(input: SearchInput): Promise<{ items: JobRow[]; nextCursor: string | null }> {
  const limit = input.limit ?? 20;
  const cursor = decodeCursor(input.cursor);
  const sort = resolveSort(input);
  const { sql, params } = buildSearchSql({ ...input, cursor, limit, sort });
  const rows = await prisma.$queryRawUnsafe<JobRow[]>(sql, ...params);
  const prevOffset = cursor && cursor.mode === "offset" ? cursor.offset : 0;
  const next = nextCursorFrom({ cursorMode: cursorModeFor(sort), rows, limit, prevOffset });
  return { items: rows.slice(0, limit), nextCursor: next ? encodeCursor(next) : null };
}

export async function jobFacets(input: JobFilterInput): Promise<FacetCounts> {
  const dims: FacetDimension[] = ["employmentType", "experienceLevel", "category", "workMode"];
  const results = await Promise.all(
    dims.map(async (dim) => {
      const { sql, params } = buildFacetSql(dim, input);
      const rows = await prisma.$queryRawUnsafe<{ key: string | null; count: number }[]>(sql, ...params);
      const map: Record<string, number> = {};
      for (const r of rows) if (r.key != null) map[r.key] = Number(r.count);
      return [dim, map] as const;
    }),
  );
  return Object.fromEntries(results) as FacetCounts;
}
