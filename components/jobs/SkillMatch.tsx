import Link from "next/link";
import { Check } from "lucide-react";
import type { SkillMatch } from "@/lib/skills/match";

export default function SkillMatchCard({
  match,
  hasCandidateSkills,
  editHref,
}: {
  match: SkillMatch;
  hasCandidateSkills: boolean;
  editHref: string;
}) {
  if (match.total === 0) return null;

  if (!hasCandidateSkills) {
    return (
      <div className="mt-6 rounded-2xl border border-border bg-card p-4 text-sm">
        <h2 className="font-semibold text-foreground">Độ khớp kỹ năng</h2>
        <p className="mt-1 text-muted-foreground">
          Thêm kỹ năng vào CV để xem độ khớp với tin này.
        </p>
        <Link href={editHref} className="mt-2 inline-block text-primary hover:underline">
          Cập nhật CV →
        </Link>
      </div>
    );
  }

  return (
    <div className="mt-6 rounded-2xl border border-border bg-card p-4">
      <h2 className="text-sm font-semibold text-foreground">Độ khớp kỹ năng</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Bạn đáp ứng{" "}
        <strong className="text-foreground">
          {match.matched.length}/{match.total}
        </strong>{" "}
        kỹ năng ({match.percent}%)
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {match.matched.map((s) => (
          <span
            key={`m-${s}`}
            className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
          >
            <Check className="h-3 w-3" aria-hidden />
            {s}
          </span>
        ))}
        {match.missing.map((s) => (
          <span
            key={`x-${s}`}
            className="inline-flex items-center rounded-full border border-border px-3 py-1 text-xs text-muted-foreground"
          >
            {s}
          </span>
        ))}
      </div>
    </div>
  );
}
