"use client";

import { useRouter } from "next/navigation";

export default function CvPicker({
  jobId,
  cvs,
  selectedCvId,
}: {
  jobId: string;
  cvs: { id: string; title: string }[];
  selectedCvId?: string;
}) {
  const router = useRouter();
  if (cvs.length < 2) return null;
  return (
    <div className="mt-6 flex items-center gap-2 text-sm">
      <label htmlFor="cv-picker" className="text-muted-foreground">
        So khớp theo CV:
      </label>
      <select
        id="cv-picker"
        value={selectedCvId ?? cvs[0]?.id}
        onChange={(e) =>
          router.push(`/jobs/${jobId}?cv=${e.target.value}`, { scroll: false })
        }
        className="rounded-md border border-input bg-background px-2 py-1 text-sm"
      >
        {cvs.map((c) => (
          <option key={c.id} value={c.id}>
            {c.title || "CV chưa đặt tên"}
          </option>
        ))}
      </select>
    </div>
  );
}
