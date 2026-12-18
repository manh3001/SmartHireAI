# Thiết kế: Gợi ý hoàn thiện CV (#4 — sub-project 4b)

Ngày: 2026-12-18
Trạng thái: Đã duyệt thiết kế, chờ viết plan

## Mục tiêu

Trợ lý chủ động (phần hồ sơ): trên dashboard ứng viên, biến **khoảng trống nội dung CV mặc định**
thành gợi ý hành động cụ thể, link thẳng tới trình sửa CV. Tất định, không AI. Sub-project 4b
(tùy chọn) của #4; bổ sung chứ không trùng `profileCompleteness` (vốn chỉ phủ hồ sơ cấp settings).

## Phạm vi

**Trong phạm vi:** hàm thuần sinh gợi ý từ dấu hiệu CV; thẻ dashboard "Hoàn thiện CV của bạn";
wiring vào dashboard ứng viên.

**Ngoài phạm vi:** 4c (insight lương); chấm chất lượng nội dung bằng AI; gợi ý theo JD cụ thể
(đã có skill gap ở trang tin); gộp vào `profileCompleteness`; CV không phải mặc định.

## Nguyên tắc & quyết định đã chốt

- Tách bạch với `profileCompleteness` (`lib/candidates/completeness.ts`) — cái đó link `/settings/profile`
  + "Tạo CV"; 4b link `/cv/{id}` (sửa nội dung CV mặc định).
- Nguồn = CV mặc định (`isDefault desc, updatedAt desc`). Không có CV → không hiện (onboarding/completeness đã nhắc "Tạo CV").
- Chỉ role CANDIDATE; không AI; không đổi schema; tính on-the-fly khi render dashboard.
- Tín hiệu xét: kỹ năng, kinh nghiệm, học vấn, dự án, tóm tắt (summary). Đủ hết → thẻ ẩn.

## Nền tảng hiện trạng (đã đọc code)

- `app/dashboard/page.tsx` nhánh CANDIDATE: đã có `cvs`, `completeness` (`profileCompleteness`),
  `JobMatchFeed` (4a). Thẻ mới đặt cạnh thẻ % hoàn thiện, trước `JobMatchFeed`.
- `CV` relations: `skills Skill[]`, `experiences Experience[]`, `educations Education[]`,
  `projects Project[]`, `profile Profile?` (`Profile.summary String @default("")`).
- `profileCompleteness` phủ: hasCV, bio, github, linkedin, website (khác phạm vi 4b).

## Thiết kế chi tiết

### 1. `lib/candidates/cv-suggestions.ts` (hàm thuần)
- `type CvSignals = { cvId: string; hasSkills: boolean; hasExperience: boolean; hasEducation: boolean; hasProjects: boolean; hasSummary: boolean }`.
- `type CvSuggestion = { key: string; label: string; href: string }`.
- `cvSuggestions(s: CvSignals): CvSuggestion[]` — với mỗi tín hiệu thiếu, đẩy một gợi ý (href = `/cv/${s.cvId}`):
  - `!hasSkills` → key `skills`, "Thêm kỹ năng vào CV"
  - `!hasExperience` → key `experience`, "Thêm kinh nghiệm làm việc"
  - `!hasEducation` → key `education`, "Thêm học vấn"
  - `!hasProjects` → key `projects`, "Thêm dự án"
  - `!hasSummary` → key `summary`, "Viết tóm tắt bản thân"
  - Thứ tự cố định như trên; đủ hết → `[]`.

### 2. `components/dashboard/CvSuggestions.tsx` (server component)
- Props `{ suggestions: CvSuggestion[] }`. `suggestions.length === 0` → `null`.
- Thẻ (kiểu `mb-6 rounded-2xl border bg-card p-4`): tiêu đề "✍️ Hoàn thiện CV của bạn";
  `<ul>` mỗi gợi ý `<Link href={s.href}>` + nhãn. Stable key = `s.key`.

### 3. `app/dashboard/page.tsx` (nhánh CANDIDATE)
- Truy vấn CV mặc định kèm dấu hiệu:
  `prisma.cV.findFirst({ where: { userId }, orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }], select: { id: true, _count: { select: { skills: true, experiences: true, educations: true, projects: true } }, profile: { select: { summary: true } } } })`.
- Nếu có CV: dựng `CvSignals` (`hasSkills = _count.skills > 0`, …, `hasSummary = (profile?.summary ?? "").trim() !== ""`),
  `const cvSug = cvSuggestions(signals)`; render `<CvSuggestions suggestions={cvSug} />` trước `<JobMatchFeed/>`.
  Không có CV → không render (bỏ qua).

### 4. Test (vitest, TDD)
- `cvSuggestions`: mỗi tín hiệu thiếu → đúng 1 gợi ý với key + href `/cv/{id}`; đủ hết → `[]`;
  tổ hợp nhiều thiếu → đúng tập + đúng thứ tự; href luôn dùng `cvId` truyền vào.
- `CvSuggestions` + wiring verify bằng `npx tsc --noEmit` + `npm run build`.

## Phương án đã cân nhắc
- **A (chọn):** hàm thuần + thẻ riêng + wiring; tách bạch `profileCompleteness`. Tất định, test được, rõ phạm vi.
- B: gộp vào `profileCompleteness` — trộn settings vs CV editor, lệch href, phá test hiện có. Loại.

## Rủi ro / lưu ý
- Trùng cảm nhận với thẻ % hoàn thiện: giảm bằng tiêu đề/khác href rõ ("Hoàn thiện CV" ↔ sửa CV, vs
  "% hoàn thiện hồ sơ" ↔ settings). Chấp nhận.
- `_count` cần đúng tên quan hệ CV (`skills/experiences/educations/projects`) — xác nhận khi code.
- Không đổi schema → không `db:push`. Không AI.
