import { computeSkillMatch, parseSkillList } from "@/lib/skills/match";

export type MatchFeedJob = {
  id: string;
  title: string;
  company: string;
  skills: string;
  createdAt: Date | string;
};

export type RankedJob = { id: string; title: string; company: string; percent: number };

// Xếp hạng tin theo % khớp kỹ năng (tất định). Loại tin không khớp gì, dưới ngưỡng, hoặc bị loại trừ.
export function rankJobMatches(
  candidateSkillNames: string[],
  jobs: MatchFeedJob[],
  opts: { minPercent: number; limit: number; excludeJobIds: string[] },
): RankedJob[] {
  const exclude = new Set(opts.excludeJobIds);
  const scored = jobs
    .filter((j) => !exclude.has(j.id))
    .map((j) => ({ job: j, m: computeSkillMatch(candidateSkillNames, parseSkillList(j.skills)) }))
    .filter((x) => x.m.total > 0 && x.m.percent >= opts.minPercent);

  scored.sort((a, b) => {
    if (b.m.percent !== a.m.percent) return b.m.percent - a.m.percent;
    return new Date(b.job.createdAt).getTime() - new Date(a.job.createdAt).getTime();
  });

  return scored.slice(0, opts.limit).map((x) => ({
    id: x.job.id,
    title: x.job.title,
    company: x.job.company,
    percent: x.m.percent,
  }));
}
