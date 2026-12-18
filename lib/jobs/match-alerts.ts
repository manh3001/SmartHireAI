import { rankJobMatches, type MatchFeedJob } from "./match-feed";

export type CandidateInput = { userId: string; skillNames: string[]; excludeJobIds: string[] };
export type JobNotification = { userId: string; jobId: string; title: string; percent: number };

// Với mỗi ứng viên, chọn top tin khớp (>= ngưỡng, loại excludeJobIds) rồi gộp phẳng thành danh sách thông báo.
export function selectJobMatchNotifications(
  candidates: CandidateInput[],
  jobs: MatchFeedJob[],
  opts: { minPercent: number; perUserLimit: number },
): JobNotification[] {
  const out: JobNotification[] = [];
  for (const c of candidates) {
    const ranked = rankJobMatches(c.skillNames, jobs, {
      minPercent: opts.minPercent,
      limit: opts.perUserLimit,
      excludeJobIds: c.excludeJobIds,
    });
    for (const r of ranked) {
      out.push({ userId: c.userId, jobId: r.id, title: r.title, percent: r.percent });
    }
  }
  return out;
}
