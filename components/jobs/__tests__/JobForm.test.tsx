import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";

const { improve } = vi.hoisted(() => ({ improve: vi.fn() }));
vi.mock("@/lib/jobs/ai-actions", () => ({ draftJobDescription: vi.fn(), improveJobDescription: improve }));
vi.mock("@/lib/jobs/salary-suggest-actions", () => ({ suggestSalary: vi.fn() }));

import JobForm from "../JobForm";
import { EMPTY_JOB_FORM } from "@/lib/jobs/job-form";

let root: Root;
let host: HTMLDivElement;
const save = vi.fn();
const button = (label: string) =>
  [...host.querySelectorAll("button")].find((b) => b.textContent === label)!;
const click = (label: string) => act(async () => button(label).click());
const description = () => host.querySelector<HTMLTextAreaElement>("#rawText")!.value;

beforeEach(async () => {
  vi.clearAllMocks();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  improve.mockResolvedValue({
    ok: true,
    improvement: { description: "Bản mới", changes: ["Chia mục"], missingInfo: ["Quyền lợi"] },
  });
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
  const initial = { ...EMPTY_JOB_FORM, title: "Dev", company: "ACME", rawText: "Bản cũ" };
  await act(async () => root.render(<JobForm mode="edit" action={save} initial={initial} />));
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

describe("JobForm in edit mode", () => {
  it("changes the description only after the proposal is applied", async () => {
    await click("Cải thiện bằng AI");
    expect(host.textContent).toContain("Quyền lợi");
    expect(description()).toBe("Bản cũ");
    await click("Áp dụng");
    expect(description()).toBe("Bản mới");
    expect(save).not.toHaveBeenCalled();
  });

  it("keeps the description when the proposal is dismissed", async () => {
    await click("Cải thiện bằng AI");
    await click("Bỏ qua");
    expect(description()).toBe("Bản cũ");
    expect(host.textContent).not.toContain("Bản mới");
  });

  it("shows a save error and keeps the input", async () => {
    save.mockResolvedValue({ error: "Lỗi lưu" });
    await click("Lưu thay đổi");
    expect(host.querySelector('[role="alert"]')?.textContent).toBe("Lỗi lưu");
    expect(host.querySelector<HTMLInputElement>("#company")!.value).toBe("ACME");
    expect((save.mock.calls[0][0] as FormData).get("rawText")).toBe("Bản cũ");
  });
});
