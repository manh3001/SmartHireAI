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
