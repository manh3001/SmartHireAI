import Link from "next/link";
import { formatSalary } from "@/lib/jobs/salary";
import type { ProfileSalaryInsight } from "@/lib/salary/profile-insight";

export default function ProfileSalaryInsightCard({ insight }: { insight: ProfileSalaryInsight | null }) {
  if (!insight) return null;
  const overall = formatSalary(insight.overallMedianMin, insight.overallMedianMax, false);
  const level =
    insight.levelLabel && insight.levelSample > 0
      ? formatSalary(insight.levelMedianMin, insight.levelMedianMax, false)
      : null;
  return (
    <div className="mb-6 rounded-2xl border border-border bg-card p-4">
      <h2 className="text-sm font-semibold text-foreground">💰 Mức lương tham khảo</h2>
      {overall && (
        <p className="mt-2 text-sm text-foreground">
          Ngành <span className="font-medium">{insight.categoryLabel}</span>: trung vị{" "}
          <span className="font-medium">{overall}</span>{" "}
          <span className="text-muted-foreground">({insight.overallSample} tin)</span>
        </p>
      )}
      {level && insight.levelLabel && (
        <p className="mt-1 text-sm text-muted-foreground">
          Ở cấp {insight.levelLabel}: {level} ({insight.levelSample} tin)
        </p>
      )}
      <Link href="/salaries" className="mt-2 inline-block text-xs text-primary hover:underline">
        Xem bảng lương đầy đủ →
      </Link>
    </div>
  );
}
