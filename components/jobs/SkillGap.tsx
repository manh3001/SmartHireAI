import { learningResourcesFor } from "@/lib/skills/learning";

export default function SkillGap({ missing }: { missing: string[] }) {
  if (missing.length === 0) return null;
  return (
    <div className="mt-6 rounded-2xl border border-border bg-card p-4">
      <h2 className="text-sm font-semibold text-foreground">Kỹ năng nên bổ sung</h2>
      <ul className="mt-3 space-y-2">
        {missing.map((skill) => (
          <li key={skill} className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm">
            <span className="font-medium text-foreground">{skill}</span>
            {learningResourcesFor(skill).map((r) => (
              <a
                key={r.url}
                href={r.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-primary hover:underline"
              >
                {r.label}
              </a>
            ))}
          </li>
        ))}
      </ul>
    </div>
  );
}
