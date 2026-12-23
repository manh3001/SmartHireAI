"use client";

import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { draftJobDescription, improveJobDescription } from "@/lib/jobs/ai-actions";
import { EMPTY_JOB_FORM, type JobFormValues } from "@/lib/jobs/job-form";
import type { JdImprovement } from "@/lib/ai/jd-improve";
import JdImprovePanel from "./JdImprovePanel";
import { formatSalary, vndToMillions } from "@/lib/jobs/salary";
import { suggestSalary } from "@/lib/jobs/salary-suggest-actions";
import { MIN_SUGGESTION_SAMPLE } from "@/lib/salary/suggestion";
import type { SalarySuggestion } from "@/lib/salary/suggestion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  EMPLOYMENT_TYPES,
  EMPLOYMENT_TYPE_LABELS,
  EXPERIENCE_LEVELS,
  EXPERIENCE_LEVEL_LABELS,
  WORK_MODES,
  WORK_MODE_LABELS,
} from "@/lib/jobs/job-fields";
import { JOB_CATEGORIES } from "@/lib/jobs/job-categories";

const selectClass =
  "w-full rounded-md border border-input bg-background px-3 py-2 text-sm";

const BASIS_LABEL: Record<SalarySuggestion["basis"], string> = {
  category_level: "theo ngành & cấp bậc",
  category: "theo ngành",
  level: "theo cấp bậc",
  overall: "toàn thị trường",
};

export default function JobForm({
  mode,
  action,
  initial = EMPTY_JOB_FORM,
}: {
  mode: "create" | "edit";
  /** Redirects on success; a returned value is an error to show. */
  action: (formData: FormData) => Promise<{ error: string }>;
  initial?: JobFormValues;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const [title, setTitle] = useState(initial.title);
  const [error, setError] = useState<string | null>(null);
  const [savePending, startSave] = useTransition();
  const [improvement, setImprovement] = useState<JdImprovement | null>(null);
  const [improvePending, startImprove] = useTransition();
  const [brief, setBrief] = useState("");
  const [rawText, setRawText] = useState(initial.rawText);
  const [skills, setSkills] = useState(initial.skills);
  const [category, setCategory] = useState(initial.category);
  const [employmentType, setEmploymentType] = useState(initial.employmentType);
  const [experienceLevel, setExperienceLevel] = useState(initial.experienceLevel);
  const [workMode, setWorkMode] = useState(initial.workMode);
  const [isPending, startTransition] = useTransition();
  const [salaryMin, setSalaryMin] = useState(initial.salaryMin);
  const [salaryMax, setSalaryMax] = useState(initial.salaryMax);
  const [sug, setSug] = useState<{ suggestion: SalarySuggestion; note: string } | null>(null);
  const [sugPending, startSug] = useTransition();

  // Not <form action>: React resets the form after an action, which would lose input on an error.
  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    setError(null);
    startSave(async () => {
      const r = await action(formData);
      if (r?.error) setError(r.error);
    });
  }

  function handleImprove() {
    if (!formRef.current) return;
    const formData = new FormData(formRef.current);
    startImprove(async () => {
      const r = await improveJobDescription(formData);
      if (r.ok) setImprovement(r.improvement);
      else toast.error(r.error);
    });
  }

  function applyImprovement() {
    if (!improvement) return;
    setRawText(improvement.description);
    setImprovement(null);
    toast.success("Đã áp dụng vào form, hãy kiểm tra rồi lưu");
  }

  function handleSuggestSalary() {
    startSug(async () => {
      const r = await suggestSalary({ title, category, experienceLevel, skills });
      if (!r.ok) {
        toast.error(r.error);
        return;
      }
      setSug({ suggestion: r.suggestion, note: r.note });
    });
  }

  function applySuggestion() {
    if (!sug) return;
    if (sug.suggestion.medianMin != null) setSalaryMin(String(vndToMillions(sug.suggestion.medianMin)));
    if (sug.suggestion.medianMax != null) setSalaryMax(String(vndToMillions(sug.suggestion.medianMax)));
  }

  function handleDraft() {
    if (rawText.trim() && !window.confirm("Nội dung mô tả hiện có sẽ bị thay bằng bản AI soạn. Tiếp tục?"))
      return;
    startTransition(async () => {
      const r = await draftJobDescription({ title, brief });
      if (!r.ok) {
        toast.error(r.error);
        return;
      }
      setRawText(r.draft.rawText);
      setSkills(r.draft.skills);
      setCategory(r.draft.category ?? "");
      setEmploymentType(r.draft.employmentType ?? "");
      setExperienceLevel(r.draft.experienceLevel ?? "");
      toast.success("Đã soạn bản nháp, hãy kiểm tra và chỉnh sửa");
    });
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} className="grid gap-3">
      <div><Label htmlFor="title">Tiêu đề vị trí</Label>
        <Input id="title" name="title" placeholder="VD: Frontend Developer" required
          value={title} onChange={(e) => setTitle(e.target.value)} /></div>

      {mode === "create" && <div className="rounded-lg border border-dashed border-primary/40 bg-primary/5 p-3">
        <Label htmlFor="jd-brief">Soạn nhanh bằng AI</Label>
        <p className="mb-2 text-xs text-muted-foreground">
          Nhập vài gạch đầu dòng (kỹ năng, kinh nghiệm, đãi ngộ...), AI sẽ soạn mô tả đầy đủ.
        </p>
        <Textarea id="jd-brief" rows={3} placeholder="VD: React + TypeScript, 2 năm KN, làm việc Hà Nội, lương thỏa thuận"
          value={brief} onChange={(e) => setBrief(e.target.value)} />
        <Button type="button" variant="outline" size="sm" className="mt-2"
          onClick={handleDraft} disabled={isPending}>
          {isPending ? "Đang soạn..." : "Soạn bằng AI"}
        </Button>
      </div>}

      <div><Label htmlFor="company">Công ty</Label>
        <Input id="company" name="company" placeholder="VD: ACME" defaultValue={initial.company} /></div>
      <div><Label htmlFor="location">Địa điểm</Label>
        <Input id="location" name="location" placeholder="VD: Hà Nội, Remote" defaultValue={initial.location} /></div>
      <div><Label htmlFor="employmentType">Loại hình làm việc</Label>
        <select id="employmentType" name="employmentType" className={selectClass}
          value={employmentType} onChange={(e) => setEmploymentType(e.target.value)}>
          <option value="">— Chọn —</option>
          {EMPLOYMENT_TYPES.map((t) => (
            <option key={t} value={t}>{EMPLOYMENT_TYPE_LABELS[t]}</option>
          ))}
        </select></div>
      <div><Label htmlFor="category">Ngành nghề</Label>
        <select id="category" name="category" className={selectClass}
          value={category} onChange={(e) => { setCategory(e.target.value); setSug(null); }}>
          <option value="">— Chọn —</option>
          {JOB_CATEGORIES.map((c) => (
            <option key={c.slug} value={c.slug}>{c.label}</option>
          ))}
        </select></div>
      <div><Label htmlFor="experienceLevel">Cấp bậc</Label>
        <select id="experienceLevel" name="experienceLevel" className={selectClass}
          value={experienceLevel} onChange={(e) => { setExperienceLevel(e.target.value); setSug(null); }}>
          <option value="">— Chọn —</option>
          {EXPERIENCE_LEVELS.map((l) => (
            <option key={l} value={l}>{EXPERIENCE_LEVEL_LABELS[l]}</option>
          ))}
        </select></div>
      <div><Label htmlFor="workMode">Hình thức làm việc</Label>
        <select id="workMode" name="workMode" className={selectClass}
          value={workMode} onChange={(e) => setWorkMode(e.target.value)}>
          <option value="">— Không rõ —</option>
          {WORK_MODES.map((w) => (
            <option key={w} value={w}>{WORK_MODE_LABELS[w]}</option>
          ))}
        </select></div>
      <div><Label htmlFor="skills">Kỹ năng yêu cầu</Label>
        <Input id="skills" name="skills" placeholder="VD: React, Node, SQL (cách nhau bởi phẩy)"
          value={skills} onChange={(e) => setSkills(e.target.value)} /></div>

      <div>
        <label className="mb-1 block text-sm font-medium text-foreground">Mức lương (triệu VND / tháng)</label>
        <div className="flex items-center gap-2">
          <Input name="salaryMin" type="number" min="0" step="any" placeholder="Từ" className="w-28"
            value={salaryMin} onChange={(e) => setSalaryMin(e.target.value)} />
          <span className="text-muted-foreground">–</span>
          <Input name="salaryMax" type="number" min="0" step="any" placeholder="Đến" className="w-28"
            value={salaryMax} onChange={(e) => setSalaryMax(e.target.value)} />
          <label className="ml-2 flex items-center gap-1 text-sm text-muted-foreground">
            <input type="checkbox" name="salaryNegotiable" value="1" defaultChecked={initial.salaryNegotiable} /> Thỏa thuận
          </label>
        </div>
        <Button type="button" variant="outline" size="sm" className="mt-2"
          onClick={handleSuggestSalary} disabled={sugPending || !category || !experienceLevel}>
          {sugPending ? "Đang tính..." : "Gợi ý lương (AI)"}
        </Button>
        {!category || !experienceLevel ? (
          <p className="mt-1 text-xs text-muted-foreground">Chọn ngành và cấp bậc để được gợi ý.</p>
        ) : null}
        {sug ? (
          <div className="mt-2 rounded-lg border border-primary/30 bg-primary/5 p-3 text-sm">
            <p className="font-medium text-foreground">
              {formatSalary(sug.suggestion.medianMin, sug.suggestion.medianMax, false) ?? "Chưa xác định"}
              <span className="ml-2 text-xs font-normal text-muted-foreground">
                {BASIS_LABEL[sug.suggestion.basis]} · {sug.suggestion.sampleSize} tin
                {sug.suggestion.sampleSize < MIN_SUGGESTION_SAMPLE ? " · ít dữ liệu" : ""}
              </span>
            </p>
            {sug.note ? <p className="mt-1 text-muted-foreground">{sug.note}</p> : null}
            <Button type="button" size="sm" className="mt-2" onClick={applySuggestion}>Áp dụng</Button>
          </div>
        ) : null}
      </div>

      <div><Label htmlFor="rawText">Mô tả công việc (JD)</Label>
        <Textarea id="rawText" name="rawText" rows={10} placeholder="Dán nội dung mô tả công việc..." required
          value={rawText} onChange={(e) => setRawText(e.target.value)} />
        {mode === "edit" && (
          <>
            <Button type="button" variant="outline" size="sm" className="mt-2"
              onClick={handleImprove} disabled={improvePending || !rawText.trim()}>
              {improvePending ? "Đang cải thiện..." : "Cải thiện bằng AI"}
            </Button>
            {improvement && (
              <JdImprovePanel current={rawText} improvement={improvement}
                onApply={applyImprovement} onDismiss={() => setImprovement(null)} />
            )}
          </>
        )}
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button type="submit" className="justify-self-start" disabled={savePending}>
        {savePending ? "Đang lưu..." : mode === "edit" ? "Lưu thay đổi" : "Đăng tin"}
      </Button>
    </form>
  );
}
