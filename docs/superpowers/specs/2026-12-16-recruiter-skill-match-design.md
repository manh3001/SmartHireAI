# Thiết kế: Độ khớp kỹ năng chiều NTD (mở rộng #2 — sub-project 1/3)

Ngày: 2026-12-16
Trạng thái: Đã duyệt thiết kế, chờ viết plan

## Mục tiêu

Cho **nhà tuyển dụng** thấy độ khớp kỹ năng của từng ứng viên với tin, **tái dùng y nguyên
engine tất định** của vòng #2 (`computeSkillMatch`/`parseSkillList`) — hoàn tất "matching 2 chiều".
Không AI, không đổi schema. Đây là sub-project 1/3 của "mở rộng #2" (còn: bộ chọn CV; skill gap→học).

## Phạm vi

**Trong phạm vi:** helper trích kỹ năng từ `cvSnapshot`; % khớp trên mỗi thẻ ứng viên ở bảng
kanban; breakdown khớp/thiếu ở trang chi tiết đơn; tổng quát hoá `SkillMatchCard` để cả ứng viên
lẫn NTD dùng chung.

**Ngoài phạm vi (sub-project sau):** bộ chọn CV cho widget ứng viên; skill gap → gợi ý học; sắp
xếp/lọc ứng viên theo % khớp; đổi logic AI `Evaluation`/screening.

## Nguyên tắc & quyết định đã chốt

- Tái dùng `lib/skills/match.ts` (`computeSkillMatch`, `parseSkillList`) và `taxonomy.ts` — KHÔNG sửa.
- **Nguồn kỹ năng ứng viên = `Application.cvSnapshot`** (ảnh chụp lúc nộp, `CvInput`), KHÔNG dùng CV
  sống (có thể đã sửa/xoá). Yêu cầu của tin = `JobDescription.skills`.
- Không AI, không đổi schema, tính on-the-fly khi render (tập nhỏ).
- Tin không khai `skills` (`total === 0`) → không có badge / card ẩn (như chiều ứng viên).

## Nền tảng hiện trạng (đã đọc code)

- `Application`: có `cvId`, `cvSnapshot Json` (là `CvInput`, `skills: {name,level}[]`), `job` relation.
- `app/jobs/[id]/applicants/page.tsx` (RECRUITER-only): `findMany` đơn → `ApplicantCard[]`
  (`{id,status,candidateName,score,coverLetter}`) → `<ApplicantsBoard>` (kanban kéo-thả).
- `ApplicantsBoard.tsx`: `type ApplicantCard`; mỗi thẻ hiện avatar, tên, `<ScoreBadge>` (điểm AI
  khi có), cover letter, link chi tiết.
- `app/jobs/[id]/applicants/[appId]/page.tsx`: đã `select` `cvSnapshot`, có `cv = cvSnapshot as CvInput`;
  `where` đã join `job: { userId }`. Hiện card "Điểm phù hợp AI" (nếu có evaluation).
- `components/jobs/SkillMatch.tsx` (#2): `SkillMatchCard` props `{ match, hasCandidateSkills, editHref }`
  — hiện câu chữ hướng ứng viên ("Bạn đáp ứng…").

## Thiết kế chi tiết

### 1. `lib/skills/snapshot.ts` (hàm thuần)
- `skillNamesFromSnapshot(snapshot: unknown): string[]` — trích an toàn tên kỹ năng từ JSON
  `cvSnapshot`: nếu `snapshot` là object có mảng `skills`, trả `skills` lọc phần tử là object có
  `name: string` không rỗng → `name`; mọi trường hợp lỗi/thiếu/không-phải-object → `[]`.

### 2. Tổng quát hoá `components/jobs/SkillMatch.tsx`
- Đổi props `SkillMatchCard`: `{ match: SkillMatch; subjectLabel?: string; emptyPrompt?: ReactNode }`.
  - `match.total === 0` → `null`.
  - `emptyPrompt != null` → render hộp nhắc đó (caller truyền khi muốn nhánh "chưa có kỹ năng").
  - ngược lại → "**{subjectLabel ?? 'Bạn'}** đáp ứng X/Y kỹ năng (NN%)" + chip khớp (✓) / thiếu (mờ).
- **Cập nhật caller ứng viên** `app/jobs/[id]/page.tsx` (#2): truyền `emptyPrompt` (hộp "Thêm kỹ năng
  vào CV… Cập nhật CV →" với `editHref`) CHỈ khi `candidateSkillNames.length === 0`; bỏ props cũ
  `hasCandidateSkills`/`editHref`. Hành vi người dùng cuối giữ nguyên.

### 3. Bảng ứng viên (`page.tsx` + `ApplicantsBoard`)
- `applicants/page.tsx`: `select` thêm `job.skills` (đã có `job` qua truy vấn riêng — bổ sung `skills`
  vào select của `job`) và mỗi đơn thêm `cvSnapshot`. Với mỗi đơn:
  `const m = computeSkillMatch(skillNamesFromSnapshot(cvSnapshot), parseSkillList(job.skills ?? ""))`;
  `skillPercent = m.total > 0 ? m.percent : null`.
- `ApplicantCard` thêm `skillPercent: number | null`. Thẻ hiện badge nhỏ "🧩 NN%" (cạnh `ScoreBadge`)
  khi `skillPercent !== null`. Kéo-thả/trạng thái không đổi.

### 4. Trang chi tiết đơn (`applicants/[appId]/page.tsx`)
- `select` thêm `job: { select: { skills: true } }` (hoặc tương đương) để lấy yêu cầu tin.
- Tính `match = computeSkillMatch(skillNamesFromSnapshot(app.cvSnapshot), parseSkillList(job.skills ?? ""))`.
- Render `<SkillMatchCard match={match} subjectLabel="Ứng viên" />` (không `emptyPrompt`) ngay sau card
  "Điểm phù hợp AI". Nếu tin trống skills → card tự ẩn (`total 0`).

### 5. Test (vitest, TDD)
- `skillNamesFromSnapshot`: snapshot đúng shape → danh sách tên; thiếu `skills`; `skills` không phải
  mảng; phần tử không có `name`/`name` rỗng → bỏ; `null`/chuỗi/không object → `[]`.
- Engine đã có test (không lặp). Component tổng quát hoá + 2 caller: verify bằng `npx tsc --noEmit`.

## Phương án đã cân nhắc
- **A (chọn):** tái dùng engine + helper trích snapshot + tổng quát hoá 1 component. Tối thiểu, DRY,
  nhất quán hai chiều.
- B: tạo component NTD riêng (SkillMatch cho NTD) — lặp phần render chip. Loại (vi phạm DRY).
- C: dùng CV sống thay vì snapshot — sai lệch khi ứng viên sửa/xoá CV sau nộp. Loại.

## Rủi ro / lưu ý
- `cvSnapshot` là `Json` tự do → `skillNamesFromSnapshot` phải guard shape cẩn thận (đơn cũ có thể
  thiếu/khác shape) để không ném lỗi khi render trang NTD.
- Tổng quát hoá `SkillMatchCard` chạm trang ứng viên của #2 (đã merge) — phải giữ nguyên hành vi:
  CV trống kỹ năng vẫn hiện nhắc "Cập nhật CV →"; có kỹ năng vẫn hiện chip.
- Không đổi schema → không `db:push`.
