import { describe, it, expect } from "vitest";
import { buildJdImprovePrompt, lostDiacritics } from "../jd-improve";

describe("buildJdImprovePrompt", () => {
  it("includes the description and the separately entered fields, so AI does not report them missing", () => {
    const p = buildJdImprovePrompt({
      title: "Kế toán", company: "ACME", rawText: "Làm sổ sách", location: "Hà Nội", salaryMin: 15_000_000,
    });
    expect(p).toContain("Tiêu đề vị trí: Kế toán");
    expect(p).toContain("Địa điểm: Hà Nội | Mức lương: Từ 15 triệu");
    expect(p).toContain("<jd>\nLàm sổ sách\n</jd>");
  });

  it("leaves out empty fields", () => {
    const p = buildJdImprovePrompt({ title: "Kế toán", company: "", rawText: "x" });
    expect(p).not.toContain("Công ty:");
    expect(p).not.toContain("các trường riêng");
  });
});

describe("lostDiacritics", () => {
  it("flags unaccented output only when the original had diacritics", () => {
    expect(lostDiacritics("Yêu cầu", "Yeu cau")).toBe(true);
    expect(lostDiacritics("Yêu cầu", "Yêu cầu công việc")).toBe(false);
    expect(lostDiacritics("Backend developer", "Backend developer role")).toBe(false);
  });
});
