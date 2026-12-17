# Thiết kế: Phỏng vấn thử bằng giọng nói (#3)

Ngày: 2026-12-17
Trạng thái: Đã duyệt thiết kế, chờ viết plan

## Mục tiêu

Nâng "phỏng vấn thử" (text, đã có) thành có **giọng nói**: TTS đọc câu hỏi, ứng viên **trả lời
bằng giọng** (STT → transcript), chấm **nội dung** (pipeline AI sẵn có) + **cách nói** (tốc độ
nói/từ đệm, tất định client). Hướng #3 của lộ trình nâng tìm việc. Dùng **Web Speech API** (miễn
phí, trình duyệt), fallback gõ text khi không hỗ trợ — không API thực nghiệm, không chi phí/deps mới.

## Phạm vi

**Trong phạm vi:** lớp voice client-side thêm vào `MockInterview` (TTS câu hỏi + STT câu trả lời,
feature-detect + fallback); hàm thuần `analyzeDelivery` (WPM + đếm từ đệm); hiển thị chỉ số cách
nói ở kết quả cho câu trả lời bằng giọng.

**Ngoài phạm vi:** Gemini Live/realtime audio; lưu DB (giữ ephemeral); đổi server actions/schema/
pipeline chấm nội dung; chấm ngữ điệu/cảm xúc; đa ngôn ngữ ngoài vi-VN.

## Nguyên tắc & quyết định đã chốt

- Tái dùng nguyên `startMockInterview`/`scoreMockInterview` (transcript là answer) — KHÔNG đổi server.
- Web Speech API client-side: `speechSynthesis` (TTS) + `SpeechRecognition`/`webkitSpeechRecognition`
  (STT, lang `vi-VN`). Không hỗ trợ STT → ẩn nút mic, giữ gõ text (fallback). TTS best-effort.
- STT transcript điền vào textarea và **vẫn sửa được** trước khi nộp (bù độ chính xác STT).
- "Cách nói" tính **tất định client** từ transcript + thời lượng nói; chỉ hiện cho câu trả lời bằng giọng.
- Không deps mới, không chi phí, CANDIDATE-only, ephemeral (như hiện tại).

## Nền tảng hiện trạng (đã đọc code)

- `components/interview-practice/MockInterview.tsx` (client): step idle→answering→result; `begin()`
  gọi `startMockInterview(jobId)`→`questions[]`; `answers[]` (textarea); `submit()` gọi
  `scoreMockInterview(jobId, qa)`→`MockScoring` (overall + perAnswer{score,feedback}).
- `lib/interview-practice/actions.ts`: 2 server action, rate-limit "ai", requireRole CANDIDATE, ephemeral.
- `lib/ai/mock-interview-schema.ts`: type `MockScoring`.

## Thiết kế chi tiết

### 1. `lib/interview-practice/delivery.ts` (hàm thuần)
- `FILLER_WORDS: string[]` — từ đệm tiếng Việt: `["ừm","à","ờ","ơ","ừ","kiểu","đại loại","thì là"]`.
- `analyzeDelivery(transcript: string, seconds: number): { words: number; wpm: number; fillers: number }`:
  - `words` = số từ (tách theo khoảng trắng, bỏ rỗng) của transcript.
  - `wpm` = `seconds > 0 ? Math.round(words / (seconds / 60)) : 0`.
  - `fillers` = tổng số lần xuất hiện các `FILLER_WORDS` dưới dạng **từ nguyên** (so khớp
    không phân biệt hoa/thường; ranh giới từ để "à" không khớp trong "nhà"). Transcript rỗng → tất cả 0.

### 2. `components/interview-practice/useSpeechRecognition.ts` (client)
- Hook `useSpeechRecognition()` → `{ supported: boolean; listening: boolean; transcript: string;
  start(): void; stop(): void; reset(): void }`. Dùng `window.SpeechRecognition ?? window.webkitSpeechRecognition`;
  `supported=false` nếu không có. Cấu hình `lang="vi-VN"`, `interimResults=false`, `continuous=true`;
  gom kết quả final vào `transcript`. Dọn dẹp khi unmount.
- `export function speak(text: string): void` — `speechSynthesis.cancel()` rồi
  `speechSynthesis.speak(new SpeechSynthesisUtterance(text))` với `lang="vi-VN"` (best-effort);
  no-op nếu không có `speechSynthesis`.

### 3. `components/interview-practice/MockInterview.tsx` (sửa)
- Thêm state: `seconds: number[]` (thời lượng nói mỗi câu), `activeQ: number | null` (câu đang ghi âm),
  và dùng `useSpeechRecognition()`.
- Mỗi câu ở step "answering":
  - Nút **🔊 Đọc câu hỏi** → `speak(question)` (ẩn nếu không có `speechSynthesis`).
  - Nút **🎤 Trả lời bằng giọng nói** (ẩn nếu `!supported`): bấm → `start()` + ghi mốc thời gian,
    đổi nhãn "⏹ Dừng"; bấm lại → `stop()`, cộng `seconds[i] += (now - mốc)/1000`, đổ `transcript`
    vào `answers[i]`, `reset()`. Textarea vẫn sửa được.
  - Chỉ cho ghi âm 1 câu tại một thời điểm (`activeQ`).
- step "result": với mỗi câu, nếu `seconds[i] > 0` → tính `analyzeDelivery(answers[i], seconds[i])`
  và hiện dòng "Cách nói: {wpm} từ/phút · Từ đệm: {fillers}" dưới feedback AI; câu gõ tay bỏ qua.
- `reset()` xoá cả `seconds`/`activeQ`. Chấm nội dung không đổi (`scoreMockInterview`).
- **Fallback:** `!supported` → không có nút mic; textarea + Đọc câu hỏi (nếu có TTS) vẫn hoạt động y như hiện tại.

### 4. Test (vitest, TDD)
- `analyzeDelivery`: đếm từ; WPM (seconds>0 và seconds=0→0); đếm từ đệm nhiều lần + hoa/thường;
  ranh giới từ ("à" không khớp trong "nhà"); transcript rỗng → {0,0,0}.
- Hook + component: verify bằng `npx tsc --noEmit` (SpeechRecognition không có trong jsdom → không
  unit-test hook; smoke thủ công trên Chrome). `npm run build` phải qua.

## Phương án đã cân nhắc
- **A (chọn):** lớp voice client trên `MockInterview` sẵn có + hàm thuần cách nói; tái dùng server.
  Rẻ, không deps, fallback an toàn.
- B: luồng voice riêng — lặp code, bỏ phí pipeline. Loại.
- C: Gemini Live realtime — thực nghiệm, tốn phí, phức tạp. Loại.

## Rủi ro / lưu ý
- `SpeechRecognition` chủ yếu Chrome/Edge (có `vi-VN`); Firefox/Safari yếu/không có → fallback gõ text
  là bắt buộc (feature-detect). STT độ chính xác vừa → cho sửa transcript trước khi nộp.
- `speechSynthesis` giọng vi tuỳ hệ máy; best-effort, không chặn luồng nếu thiếu.
- Mic cần quyền trình duyệt; nếu người dùng từ chối, `SpeechRecognition` báo lỗi → hook nuốt lỗi,
  dừng `listening`, giữ textarea để gõ.
- Không có env/khoá/chi phí mới; không đổi schema → không `db:push`.
