import Link from "next/link";
import { X } from "lucide-react";
import { activeFilterChips, hrefWithout, type RawParams } from "@/lib/jobs/search-params";

export default function ActiveFilters({ raw }: { raw: RawParams }) {
  const chips = activeFilterChips(raw);
  if (chips.length === 0) return null;
  return (
    <div className="mb-4 flex flex-wrap items-center gap-2">
      {chips.map((c) => (
        <Link
          key={`${c.paramKey}:${c.value}`}
          href={hrefWithout(raw, c.paramKey, c.value)}
          className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-3 py-1 text-xs text-foreground hover:bg-muted"
        >
          {c.label}
          <X className="h-3 w-3" aria-label={`Bỏ lọc ${c.label}`} />
        </Link>
      ))}
      <Link href="/jobs" className="text-xs text-primary hover:underline">Xoá tất cả</Link>
    </div>
  );
}
