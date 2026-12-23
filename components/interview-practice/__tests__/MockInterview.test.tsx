import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";

vi.mock("@/lib/interview-practice/actions", () => ({
  startMockInterview: vi.fn(async () => ({ ok: true, questions: ["Q1", "Q2"] })),
  scoreMockInterview: vi.fn(),
}));

import MockInterview from "../MockInterview";

class FakeRecognition {
  static last: FakeRecognition;
  onresult: ((e: unknown) => void) | null = null;
  onend: (() => void) | null = null;
  onerror: (() => void) | null = null;
  start = vi.fn();
  stop = vi.fn();
  constructor() {
    FakeRecognition.last = this;
  }
  say(text: string) {
    this.onresult?.({ resultIndex: 0, results: [{ 0: { transcript: text } }] });
  }
}

let root: Root;
let host: HTMLDivElement;
const button = (label: string, n = 0) =>
  [...host.querySelectorAll("button")].filter((b) => b.textContent?.includes(label))[n];
const click = (b: HTMLButtonElement) => act(async () => b.click());
const answers = () => [...host.querySelectorAll("textarea")].map((t) => t.value);

async function renderStarted() {
  await act(async () => root.render(<MockInterview jobId="j1" />));
  await click(button("Bắt đầu phỏng vấn thử"));
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

describe("MockInterview voice answers", () => {
  it("hides the mic button when speech recognition is unsupported", async () => {
    await renderStarted();
    expect(answers()).toEqual(["", ""]);
    expect(button("Trả lời bằng giọng nói")).toBeUndefined();
  });

  it("accumulates speech into the question being recorded only", async () => {
    vi.stubGlobal("webkitSpeechRecognition", FakeRecognition);
    await renderStarted();
    await click(button("Trả lời bằng giọng nói", 0));
    await act(async () => FakeRecognition.last.say("xin"));
    await act(async () => FakeRecognition.last.say("chào"));
    expect(answers()).toEqual(["xin chào", ""]);

    await click(button("Dừng"));
    expect(FakeRecognition.last.stop).toHaveBeenCalled();
    await click(button("Trả lời bằng giọng nói", 1));
    await act(async () => FakeRecognition.last.say("câu hai"));
    expect(answers()).toEqual(["xin chào", "câu hai"]);
  });

  it("clears the previous answer when recording again", async () => {
    vi.stubGlobal("webkitSpeechRecognition", FakeRecognition);
    await renderStarted();
    await click(button("Trả lời bằng giọng nói", 0));
    await act(async () => FakeRecognition.last.say("cũ"));
    await click(button("Dừng"));
    await click(button("Trả lời bằng giọng nói", 0));
    expect(answers()).toEqual(["", ""]);
  });
});
