import type { JdImprovement } from "@/lib/ai/jd-improve";
import { Button } from "@/components/ui/button";

function Version({ title, text }: { title: string; text: string }) {
  return (
    <div className="min-w-0">
      <h3 className="mb-1 text-xs font-medium text-muted-foreground">{title}</h3>
      <div
        tabIndex={0}
        role="region"
        aria-label={title}
        className="max-h-96 overflow-y-auto whitespace-pre-wrap break-words rounded-md border border-border bg-background p-3 text-sm text-foreground"
      >
        {text}
      </div>
    </div>
  );
}

function Notes({ title, items }: { title: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <div>
      <h3 className="text-sm font-medium text-foreground">{title}</h3>
      <ul className="mt-1 list-disc pl-5 text-sm text-muted-foreground">
        {items.map((item, i) => <li key={i}>{item}</li>)}
      </ul>
    </div>
  );
}

export default function JdImprovePanel({
  current,
  improvement,
  onApply,
  onDismiss,
}: {
  current: string;
  improvement: JdImprovement;
  onApply: () => void;
  onDismiss: () => void;
}) {
  return (
    <div className="mt-3 grid gap-3 rounded-lg border border-primary/30 bg-primary/5 p-3">
      <div className="grid gap-3 md:grid-cols-2">
        <Version title="Bản hiện tại" text={current} />
        <Version title="Bản AI đề xuất" text={improvement.description} />
      </div>
      <Notes title="Đã thay đổi" items={improvement.changes} />
      <Notes title="Thông tin còn thiếu, bạn nên tự bổ sung" items={improvement.missingInfo} />
      <div className="flex gap-2">
        <Button type="button" size="sm" onClick={onApply}>Áp dụng</Button>
        <Button type="button" size="sm" variant="outline" onClick={onDismiss}>Bỏ qua</Button>
      </div>
    </div>
  );
}
