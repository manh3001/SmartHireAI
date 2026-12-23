export const MIN_COMPARE = 2;
export const MAX_COMPARE = 3;

export function compareHref(jobIds: string[]): string {
  return `/jobs/saved/compare?ids=${jobIds.map(encodeURIComponent).join(",")}`;
}

/** Reads the job ids from the `ids` query parameter, without duplicates and up to the limit. */
export function parseCompareIds(raw: string | string[] | undefined): string[] {
  const ids = [raw ?? []]
    .flat()
    .flatMap((value) => value.split(","))
    .map((id) => id.trim())
    .filter(Boolean);
  return [...new Set(ids)].slice(0, MAX_COMPARE);
}
