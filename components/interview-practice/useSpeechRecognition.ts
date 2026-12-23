"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";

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

// Browser support never changes after load, so there is nothing to subscribe to.
const subscribeNever = () => () => {};

export function useSpeechRecognition(): {
  supported: boolean;
  listening: boolean;
  /** Starts a new recording; onTranscript receives the full text so far each time it grows. */
  start: (onTranscript: (text: string) => void) => void;
  stop: () => void;
  /** Drops the current recording: later results are ignored. */
  reset: () => void;
} {
  const supported = useSyncExternalStore(
    subscribeNever,
    () => getRecognitionCtor() !== null,
    () => false,
  );
  const [listening, setListening] = useState(false);
  const transcriptRef = useRef("");
  const onTranscriptRef = useRef<((text: string) => void) | null>(null);
  const recRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    const Ctor = getRecognitionCtor();
    if (!Ctor) return;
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
      if (!chunk) return;
      transcriptRef.current = (transcriptRef.current ? transcriptRef.current + " " : "") + chunk;
      onTranscriptRef.current?.(transcriptRef.current);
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

  function start(onTranscript: (text: string) => void): void {
    if (!recRef.current) return;
    transcriptRef.current = "";
    onTranscriptRef.current = onTranscript;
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
    transcriptRef.current = "";
    onTranscriptRef.current = null;
  }

  return { supported, listening, start, stop, reset };
}

// Đọc văn bản thành tiếng (best-effort). No-op nếu trình duyệt không hỗ trợ.
export function speak(text: string): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "vi-VN";
  window.speechSynthesis.speak(u);
}
