import Link from "next/link";
import type { RankedJob } from "@/lib/jobs/match-feed";

export default function JobMatchFeed({ jobs }: { jobs: RankedJob[] }) {
  if (jobs.length === 0) return null;
  return (
    <div className="mb-6 rounded-2xl border border-border bg-card p-4">
      <h2 className="text-sm font-semibold text-foreground">💡 Việc khớp cao cho bạn</h2>
      <ul className="mt-3 flex flex-col gap-2">
        {jobs.map((j) => (
          <li key={j.id}>
            <Link
              href={`/jobs/${j.id}`}
              className="flex items-center justify-between gap-2 rounded-lg border border-border px-3 py-2 text-sm hover:bg-muted"
            >
              <span className="min-w-0">
                <span className="block truncate font-medium text-foreground">
                  {j.title || "(chưa có tiêu đề)"}
                </span>
                <span className="block truncate text-xs text-muted-foreground">{j.company || "—"}</span>
              </span>
              <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                {j.percent}% khớp
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
