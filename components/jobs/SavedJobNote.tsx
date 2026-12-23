"use client";

import { useId, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { saveJobNote } from "@/lib/jobs/saved-actions";
import { MAX_NOTE_LENGTH } from "@/lib/jobs/saved-note";

export default function SavedJobNote({
  jobId,
  jobTitle,
  initialNote,
}: {
  jobId: string;
  jobTitle: string;
  initialNote: string;
}) {
  const hintId = useId();
  const [savedNote, setSavedNote] = useState(initialNote);
  const [note, setNote] = useState(initialNote);
  const [isPending, startTransition] = useTransition();
  const [startsOpen] = useState(initialNote !== "");

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const r = await saveJobNote(jobId, note);
      if (r.ok) {
        setSavedNote(r.note);
        setNote(r.note);
        toast.success(r.note ? "Đã lưu ghi chú" : "Đã xóa ghi chú");
      } else {
        toast.error(r.error);
      }
    });
  }

  return (
    <details open={startsOpen} className="text-sm">
      <summary className="cursor-pointer text-muted-foreground hover:text-foreground">Ghi chú của bạn</summary>
      <form onSubmit={onSubmit} className="mt-2 flex flex-col gap-2">
        <Textarea
          aria-label={`Ghi chú cho tin ${jobTitle}`}
          aria-describedby={hintId}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={MAX_NOTE_LENGTH}
          disabled={isPending}
          placeholder="Ví dụ: hỏi lại về thưởng tháng 13"
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p id={hintId} className="text-xs text-muted-foreground">
            Chỉ bạn thấy ghi chú này · {note.length}/{MAX_NOTE_LENGTH}
          </p>
          <Button type="submit" size="sm" variant="outline" disabled={isPending || note.trim() === savedNote}>
            {isPending ? "Đang lưu..." : "Lưu ghi chú"}
          </Button>
        </div>
      </form>
    </details>
  );
}
