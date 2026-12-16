import Link from "next/link";
import { hrefWithSort, type RawParams } from "@/lib/jobs/search-params";
import type { SortMode } from "@/lib/jobs/search-query";

const OPTIONS: { value: SortMode; label: string }[] = [
  { value: "relevance", label: "Liên quan" },
  { value: "newest", label: "Mới nhất" },
  { value: "salary", label: "Lương cao" },
];

export default function SortBar({ raw, current, hasTerm }: { raw: RawParams; current: SortMode; hasTerm: boolean }) {
  return (
    <div className="mb-3 flex items-center gap-2 text-sm">
      <span className="text-muted-foreground">Sắp xếp:</span>
      {OPTIONS.filter((o) => o.value !== "relevance" || hasTerm).map((o) => (
        <Link
          key={o.value}
          href={hrefWithSort(raw, o.value)}
          aria-current={o.value === current ? "true" : undefined}
          className={o.value === current ? "font-semibold text-primary" : "text-foreground hover:underline"}
        >
          {o.label}
        </Link>
      ))}
    </div>
  );
}
