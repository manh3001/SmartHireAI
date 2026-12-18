import Link from "next/link";
import type { CvSuggestion } from "@/lib/candidates/cv-suggestions";

export default function CvSuggestions({ suggestions }: { suggestions: CvSuggestion[] }) {
  if (suggestions.length === 0) return null;
  return (
    <div className="mb-6 rounded-2xl border border-border bg-card p-4">
      <h2 className="text-sm font-semibold text-foreground">✍️ Hoàn thiện CV của bạn</h2>
      <ul className="mt-3 flex flex-col gap-2">
        {suggestions.map((s) => (
          <li key={s.key}>
            <Link
              href={s.href}
              className="flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm text-foreground hover:bg-muted"
            >
              <span className="text-muted-foreground">→</span>
              {s.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
