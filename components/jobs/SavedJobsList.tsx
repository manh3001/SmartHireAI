"use client";

import { useState } from "react";
import Link from "next/link";
import SaveJobButton from "@/app/jobs/SaveJobButton";
import JobCard, { type JobCardData } from "@/components/JobCard";
import SavedJobNote from "@/components/jobs/SavedJobNote";
import { Button, buttonVariants } from "@/components/ui/button";
import { compareHref, MAX_COMPARE, MIN_COMPARE } from "@/lib/jobs/compare";

export type SavedJobItem = { job: JobCardData; note: string };

export default function SavedJobsList({ items }: { items: SavedJobItem[] }) {
  const [picked, setPicked] = useState<string[]>([]);
  // A picked job may have been removed from the list since.
  const selected = picked.filter((id) => items.some(({ job }) => job.id === id));
  const canCompare = items.length >= MIN_COMPARE;

  function toggle(id: string) {
    setPicked(selected.includes(id) ? selected.filter((s) => s !== id) : [...selected, id]);
  }

  return (
    <>
      {canCompare && (
        <p className="mb-3 text-sm text-muted-foreground">
          Chọn {MIN_COMPARE} đến {MAX_COMPARE} tin để so sánh cạnh nhau.
        </p>
      )}
      <ul className="flex flex-col gap-5">
        {items.map(({ job, note }) => {
          const title = job.title || "(chưa có tiêu đề)";
          const isSelected = selected.includes(job.id);
          return (
            <li key={job.id}>
              <JobCard
                job={job}
                href={`/jobs/${job.id}`}
                selected={isSelected}
                saveSlot={<SaveJobButton jobId={job.id} initialSaved={true} />}
              />
              <div className="mt-2 flex flex-col gap-2 px-1">
                {canCompare && (
                  <label className="flex w-fit items-center gap-2 text-sm text-foreground has-disabled:text-muted-foreground">
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-primary"
                      checked={isSelected}
                      disabled={!isSelected && selected.length >= MAX_COMPARE}
                      onChange={() => toggle(job.id)}
                    />
                    <span>
                      So sánh<span className="sr-only"> {title}</span>
                    </span>
                  </label>
                )}
                <SavedJobNote jobId={job.id} jobTitle={title} initialNote={note} />
              </div>
            </li>
          );
        })}
      </ul>
      {selected.length > 0 && (
        <div className="sticky bottom-4 z-10 mt-6 flex items-center justify-between gap-3 rounded-xl border border-border bg-background p-3 shadow-lg">
          <p className="text-sm text-foreground" aria-live="polite">
            Đã chọn {selected.length}/{MAX_COMPARE} tin
          </p>
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" onClick={() => setPicked([])}>
              Bỏ chọn
            </Button>
            {selected.length >= MIN_COMPARE ? (
              <Link href={compareHref(selected)} className={buttonVariants({ size: "sm" })}>
                Xem so sánh
              </Link>
            ) : (
              <Button size="sm" disabled>
                Chọn thêm 1 tin
              </Button>
            )}
          </div>
        </div>
      )}
    </>
  );
}
