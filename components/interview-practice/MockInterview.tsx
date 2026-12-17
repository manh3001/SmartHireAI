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
    if (listening) stop();
    reset();
    startedAt.current = null;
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
