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
