# Voice Mock Interview Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Thêm giọng nói vào "phỏng vấn thử": TTS đọc câu hỏi, STT (vi-VN) nghe câu trả lời → transcript, chấm nội dung (pipeline sẵn có) + cách nói (WPM/từ đệm tất định), fallback gõ text.

**Architecture:** Lớp voice client-side trên `MockInterview` hiện có qua Web Speech API (feature-detect + fallback), một hook `useSpeechRecognition` + helper `speak`, và hàm thuần `analyzeDelivery`. Server actions/pipeline chấm giữ nguyên.

**Tech Stack:** Next.js 16, React 19, TypeScript, vitest, Web Speech API (browser, no deps).

## Global Constraints

- Tái dùng `startMockInterview`/`scoreMockInterview` (`lib/interview-practice/actions.ts`) + `MockScoring` — KHÔNG đổi server/schema/pipeline chấm.
- Web Speech API CLIENT-ONLY: `speechSynthesis` (TTS) + `SpeechRecognition`/`webkitSpeechRecognition` (STT, lang `vi-VN`). Không hỗ trợ STT → ẩn nút mic, giữ gõ text (fallback). TTS best-effort, no-op nếu thiếu.
- KHÔNG thêm dependency, env, hay chi phí; KHÔNG đổi Prisma schema (không `db:push`). CANDIDATE-only, ephemeral (như hiện tại).
- "Cách nói" tính tất định client; chỉ hiện cho câu trả lời bằng giọng (`seconds[i] > 0`).
- Tránh kiểu `any` (eslint-config-next) — khai báo interface tối thiểu cho Web Speech + cast qua `unknown`.
- Test co-located `lib/interview-practice/__tests__/*.test.ts` (vitest). Kết thúc: `npx tsc --noEmit` 0 + `npm test` xanh + `npm run build` OK.

---

### Task 1: `lib/interview-practice/delivery.ts` — chấm cách nói

**Files:**
- Create: `lib/interview-practice/delivery.ts`
- Test: `lib/interview-practice/__tests__/delivery.test.ts`

**Interfaces:**
- Produces: `FILLER_WORDS: string[]`; `analyzeDelivery(transcript: string, seconds: number): { words: number; wpm: number; fillers: number }`.

- [ ] **Step 1: Viết test thất bại `lib/interview-practice/__tests__/delivery.test.ts`**

```ts
import { describe, it, expect } from "vitest";
import { analyzeDelivery } from "../delivery";

describe("analyzeDelivery", () => {
  it("dem tu + wpm (seconds>0)", () => {
    const r = analyzeDelivery("một hai ba bốn năm sáu", 30);
    expect(r.words).toBe(6);
    expect(r.wpm).toBe(12); // 6 / (30/60) = 12
  });
  it("seconds<=0 -> wpm 0", () => {
    expect(analyzeDelivery("tôi là lập trình viên", 0).wpm).toBe(0);
    expect(analyzeDelivery("a b c", -5).wpm).toBe(0);
  });
  it("transcript rong -> tat ca 0", () => {
    expect(analyzeDelivery("   ", 10)).toEqual({ words: 0, wpm: 0, fillers: 0 });
  });
  it("dem tu dem (nhieu lan + hoa/thuong)", () => {
    const r = analyzeDelivery("Ừm tôi à nghĩ ừm rằng", 12);
    expect(r.fillers).toBe(3); // Ừm, à, ừm
  });
  it("tu dem phai la tu nguyen (khong khop trong 'nha')", () => {
    expect(analyzeDelivery("tôi ở nhà", 10).fillers).toBe(0);
  });
  it("tu dem nhieu am tiet (dai loai / thi la)", () => {
    expect(analyzeDelivery("đại loại là vậy, kiểu thế", 10).fillers).toBe(2); // "đại loại" + "kiểu"
  });
});
```

- [ ] **Step 2: Chạy test để xác nhận fail**

Run: `npm test -- interview-practice/__tests__/delivery`
Expected: FAIL (module chưa tồn tại).

- [ ] **Step 3: Tạo `lib/interview-practice/delivery.ts`**

```ts
// Từ đệm tiếng Việt thường gặp khi nói (đã lowercase).
export const FILLER_WORDS: string[] = ["ừm", "à", "ờ", "ơ", "ừ", "kiểu", "đại loại", "thì là"];

// Chấm "cách nói" tất định từ transcript + thời lượng nói (giây).
export function analyzeDelivery(
  transcript: string,
  seconds: number,
): { words: number; wpm: number; fillers: number } {
  const trimmed = transcript.trim();
  const words = trimmed === "" ? 0 : trimmed.split(/\s+/).filter(Boolean).length;
  const wpm = seconds > 0 ? Math.round(words / (seconds / 60)) : 0;

  const lower = trimmed.toLowerCase();
  let fillers = 0;
  for (const f of FILLER_WORDS) {
    const escaped = f.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    // Khớp từ nguyên: không có chữ cái (\p{L}) liền trước/sau (để "à" không khớp trong "nhà").
    const re = new RegExp(`(?<!\\p{L})${escaped}(?!\\p{L})`, "giu");
    const matches = lower.match(re);
    if (matches) fillers += matches.length;
  }
  return { words, wpm, fillers };
}
```

- [ ] **Step 4: Chạy test**

Run: `npm test -- interview-practice/__tests__/delivery`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/interview-practice/delivery.ts lib/interview-practice/__tests__/delivery.test.ts
git commit -m "feat(interview): analyzeDelivery cham cach noi (wpm + tu dem)"
```

---

### Task 2: `components/interview-practice/useSpeechRecognition.ts` — hook STT + speak TTS

**Files:**
- Create: `components/interview-practice/useSpeechRecognition.ts`

**Interfaces:**
- Produces:
  - `useSpeechRecognition(): { supported: boolean; listening: boolean; transcript: string; start(): void; stop(): void; reset(): void }`.
  - `speak(text: string): void`.

- [ ] **Step 1: Tạo `components/interview-practice/useSpeechRecognition.ts`**

```ts
"use client";

import { useEffect, useRef, useState } from "react";

// Kiểu tối thiểu cho Web Speech API (tránh any; không có trong lib.dom chuẩn ổn định).
type SpeechRecognitionResultLike = { 0: { transcript: string } };
type SpeechRecognitionEventLike = {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
};
type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
};
type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function useSpeechRecognition(): {
  supported: boolean;
  listening: boolean;
  transcript: string;
  start: () => void;
  stop: () => void;
  reset: () => void;
} {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const recRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    const Ctor = getRecognitionCtor();
    if (!Ctor) return;
    setSupported(true);
    const rec = new Ctor();
    rec.lang = "vi-VN";
    rec.interimResults = false;
    rec.continuous = true;
    rec.onresult = (e) => {
      let text = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        text += e.results[i][0].transcript;
      }
      const chunk = text.trim();
      if (chunk) setTranscript((prev) => (prev ? prev + " " : "") + chunk);
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    recRef.current = rec;
    return () => {
      try {
        rec.stop();
      } catch {
        /* ignore */
      }
      recRef.current = null;
    };
  }, []);

  function start(): void {
    if (!recRef.current) return;
    setTranscript("");
    try {
      recRef.current.start();
      setListening(true);
    } catch {
      /* already started */
    }
  }
  function stop(): void {
    if (!recRef.current) return;
    try {
      recRef.current.stop();
    } catch {
      /* ignore */
    }
    setListening(false);
  }
  function reset(): void {
    setTranscript("");
  }

  return { supported, listening, transcript, start, stop, reset };
}

// Đọc văn bản thành tiếng (best-effort). No-op nếu trình duyệt không hỗ trợ.
export function speak(text: string): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "vi-VN";
  window.speechSynthesis.speak(u);
}
```

- [ ] **Step 2: Kiểm biên dịch**

Run: `npx tsc --noEmit`
Expected: 0 lỗi (chưa ai import; `SpeechSynthesisUtterance`/`speechSynthesis` có trong lib.dom).

- [ ] **Step 3: Commit**

```bash
git add components/interview-practice/useSpeechRecognition.ts
git commit -m "feat(interview): useSpeechRecognition hook + speak (Web Speech)"
```

---

### Task 3: Tích hợp voice vào `MockInterview.tsx`

**Files:**
- Modify: `components/interview-practice/MockInterview.tsx`

**Interfaces:**
- Consumes: `useSpeechRecognition`, `speak` (Task 2); `analyzeDelivery` (Task 1); `startMockInterview`/`scoreMockInterview`/`MockScoring` (hiện có).

- [ ] **Step 1: Viết lại `components/interview-practice/MockInterview.tsx`**

```tsx
"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { startMockInterview, scoreMockInterview } from "@/lib/interview-practice/actions";
import type { MockScoring } from "@/lib/ai/mock-interview-schema";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useSpeechRecognition, speak } from "./useSpeechRecognition";
import { analyzeDelivery } from "@/lib/interview-practice/delivery";

type Step = "idle" | "answering" | "result";

export default function MockInterview({ jobId }: { jobId: string }) {
  const [step, setStep] = useState<Step>("idle");
  const [questions, setQuestions] = useState<string[]>([]);
  const [answers, setAnswers] = useState<string[]>([]);
  const [seconds, setSeconds] = useState<number[]>([]);
  const [activeQ, setActiveQ] = useState<number | null>(null);
  const [result, setResult] = useState<MockScoring | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const { supported, listening, transcript, start, stop, reset } = useSpeechRecognition();
  const startedAt = useRef<number | null>(null);

  // Trong lúc ghi âm câu activeQ, đổ transcript (có thể cập nhật dần) vào đáp án câu đó.
  useEffect(() => {
    if (activeQ !== null) {
      setAnswers((a) => a.map((v, j) => (j === activeQ ? transcript : v)));
    }
  }, [transcript, activeQ]);

  function begin() {
    setError(null);
    startTransition(async () => {
      const res = await startMockInterview(jobId);
      if (res.ok) {
        setQuestions(res.questions);
        setAnswers(res.questions.map(() => ""));
        setSeconds(res.questions.map(() => 0));
        setStep("answering");
      } else setError(res.error);
    });
  }

  function toggleMic(i: number) {
    if (activeQ === i && listening) {
      stop();
      if (startedAt.current !== null) {
        const elapsed = (Date.now() - startedAt.current) / 1000;
        setSeconds((s) => s.map((v, j) => (j === i ? v + elapsed : v)));
        startedAt.current = null;
      }
      setActiveQ(null);
    } else {
      reset();
      setActiveQ(i);
      startedAt.current = Date.now();
      start();
    }
  }

  function submit() {
    setError(null);
    startTransition(async () => {
      const qa = questions.map((question, i) => ({ question, answer: answers[i] ?? "" }));
      const res = await scoreMockInterview(jobId, qa);
      if (res.ok) {
        setResult(res.result);
        setStep("result");
      } else setError(res.error);
    });
  }

  function resetAll() {
    setStep("idle");
    setQuestions([]);
    setAnswers([]);
    setSeconds([]);
    setActiveQ(null);
    setResult(null);
    setError(null);
  }

  return (
    <div className="flex flex-col gap-4">
      {error && <p className="text-sm text-destructive">{error}</p>}

      {step === "idle" && (
        <div>
          <p className="text-sm text-muted-foreground">
            AI sẽ tạo 5 câu hỏi phỏng vấn dựa trên tin này. Trả lời (gõ hoặc nói) rồi nhận nhận xét & điểm.
          </p>
          <Button className="mt-3" onClick={begin} disabled={isPending}>
            {isPending ? "Đang tạo câu hỏi..." : "Bắt đầu phỏng vấn thử"}
          </Button>
        </div>
      )}

      {step === "answering" && (
        <div className="flex flex-col gap-4">
          {questions.map((q, i) => (
            <div key={i}>
              <div className="flex items-center gap-2">
                <p className="font-medium text-foreground">Câu {i + 1}: {q}</p>
                <button
                  type="button"
                  onClick={() => speak(q)}
                  className="text-xs text-primary hover:underline"
                  aria-label={`Đọc câu hỏi ${i + 1}`}
                >
                  🔊 Đọc
                </button>
              </div>
              <Textarea
                className="mt-1"
                rows={3}
                value={answers[i] ?? ""}
                onChange={(e) => setAnswers((a) => a.map((v, j) => (j === i ? e.target.value : v)))}
                placeholder="Câu trả lời của bạn..."
              />
              {supported && (
                <button
                  type="button"
                  onClick={() => toggleMic(i)}
                  disabled={activeQ !== null && activeQ !== i}
                  className="mt-1 text-xs text-primary hover:underline disabled:opacity-50"
                >
                  {activeQ === i && listening ? "⏹ Dừng" : "🎤 Trả lời bằng giọng nói"}
                </button>
              )}
            </div>
          ))}
          <Button onClick={submit} disabled={isPending || listening} className="self-start">
            {isPending ? "Đang chấm..." : "Nộp & chấm điểm"}
          </Button>
        </div>
      )}

      {step === "result" && result && (
        <div className="flex flex-col gap-4">
          <div className="rounded-2xl border border-border bg-card p-4">
            <div className="text-3xl font-bold text-brand-gradient">{result.overall.score}/100</div>
            <p className="mt-1 text-sm text-foreground">{result.overall.summary}</p>
            {result.overall.tips.length > 0 && (
              <ul className="mt-2 list-disc pl-5 text-sm text-muted-foreground">
                {result.overall.tips.map((t, i) => <li key={i}>{t}</li>)}
              </ul>
            )}
          </div>
          <div className="flex flex-col gap-3">
            {result.perAnswer.map((a, i) => {
              const spoken = (seconds[i] ?? 0) > 0;
              const d = spoken ? analyzeDelivery(answers[i] ?? "", seconds[i]) : null;
              return (
                <div key={i} className="rounded-xl border border-border p-3">
                  <p className="text-sm font-medium text-foreground">Câu {i + 1}: {questions[i]}</p>
                  <p className="mt-1 text-sm text-primary">Điểm: {a.score}/10</p>
                  <p className="mt-1 text-sm text-muted-foreground">{a.feedback}</p>
                  {d && (
                    <p className="mt-1 text-xs text-muted-foreground">
                      Cách nói: {d.wpm} từ/phút · Từ đệm: {d.fillers}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
          <Button variant="outline" onClick={resetAll} className="self-start">Làm lại</Button>
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Kiểm biên dịch + test + build**

Run: `npx tsc --noEmit` → 0 lỗi.
Run: `npm test` → toàn bộ xanh (delivery test mới xanh).
Run: `npm run build` → thành công (route `/jobs/[id]/interview-practice` build sạch).

- [ ] **Step 3: Smoke thủ công (ghi chú — Chrome)**

Mở `/jobs/[id]/interview-practice` (vai CANDIDATE) trên Chrome: Bắt đầu → mỗi câu bấm "🔊 Đọc" (nghe câu hỏi), bấm "🎤 Trả lời bằng giọng nói" → nói → "⏹ Dừng" (transcript vào ô, sửa được) → Nộp. Kết quả hiện điểm nội dung + dòng "Cách nói: WPM · Từ đệm" cho câu nói. Trên Firefox: không có nút mic (fallback gõ), "🔊 Đọc" vẫn chạy nếu có TTS.

- [ ] **Step 4: Commit**

```bash
git add components/interview-practice/MockInterview.tsx
git commit -m "feat(interview): phong van bang giong noi (TTS + STT + cham cach noi)"
```

---

## Self-Review

- **Spec coverage:** §1 `analyzeDelivery`→Task1; §2 hook+speak→Task2; §3 MockInterview voice (TTS câu hỏi, STT câu trả lời, timing, fallback, hiển thị cách nói)→Task3; §4 test→Task1 (hook/component verify tsc/build). Đủ.
- **Placeholder scan:** mọi step có code/câu lệnh thật; `FILLER_WORDS` + regex cụ thể; không TODO.
- **Type consistency:** `analyzeDelivery(transcript, seconds): { words, wpm, fillers }` (Task1) dùng ở Task3; `useSpeechRecognition()` trả `{ supported, listening, transcript, start, stop, reset }` + `speak` (Task2) dùng đúng ở Task3; `MockScoring`/`startMockInterview`/`scoreMockInterview` không đổi. `seconds[i] > 0` gate khớp giữa timing (Task3 toggleMic) và hiển thị.
- **Lint:** Task2 tránh `any` bằng interface + cast qua `unknown`; `catch {}` có comment để không trống.
- **Thứ tự:** Task1/2 độc lập trước Task3 (dùng cả hai). Đúng.
