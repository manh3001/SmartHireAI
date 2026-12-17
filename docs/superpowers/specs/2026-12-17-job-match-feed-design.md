# Thiết kế: "Việc khớp cao cho bạn" (#4 — sub-project 4a)

Ngày: 2026-12-17
Trạng thái: Đã duyệt thiết kế, chờ viết plan

## Mục tiêu

Trợ lý nghề nghiệp chủ động (dạng "kéo"): trên dashboard ứng viên, gợi ý **các tin mới khớp cao**
với kỹ năng của họ — sắp theo **% khớp kỹ năng tất định** (dùng engine #2), không AI. Sub-project
4a của #4; là nền cho 4d (đẩy thông báo tin khớp cao) sau.

## Phạm vi

**Trong phạm vi:** hàm thuần xếp hạng tin theo độ khớp; thẻ dashboard "Việc khớp cao cho bạn"
(top tin công khai gần đây, % khớp ≥ ngưỡng, loại tin đã ứng tuyển); wiring vào dashboard ứng viên.

**Ngoài phạm vi (sub-project sau):** đẩy thông báo/email (4d); nhắc cải thiện hồ sơ (4b); insight
lương theo hồ sơ (4c); bộ chọn CV cho feed (dùng CV mặc định); phân trang/trang riêng; lưu DB.

## Nguyên tắc & quyết định đã chốt

- Tái dùng `computeSkillMatch`/`parseSkillList` (`lib/skills/match.ts`) — KHÔNG sửa engine.
- Nguồn kỹ năng ứng viên = CV mặc định (`isDefault desc, updatedAt desc` → `skills.name`), như /jobs/[id].
- Chọn: top **5** tin có **% khớp ≥ 40**, sắp `percent` giảm dần (hoà → `createdAt` mới hơn), **loại
  tin đã ứng tuyển**. Không có match / CV chưa khai kỹ năng → thẻ ẩn.
- Chỉ role CANDIDATE; không AI; không đổi schema; tính on-the-fly khi render dashboard (quy mô nhỏ).

## Nền tảng hiện trạng (đã đọc code)

- `app/dashboard/page.tsx` nhánh CANDIDATE: đã lấy `cvs`, `candidateProfile`, `profileCompleteness`,
  `appCount`; render thẻ % hoàn thiện (`ProfileCompleteness compact`) + `CandidateStats` + danh sách CV.
- `lib/skills/match.ts`: `computeSkillMatch(candidate, jobRequired) → { matched, missing, total, percent }`,
  `parseSkillList`. Engine tất định (#2).
- `JobDescription`: `isPublic`, `skills` (chuỗi tự do), `createdAt`. `Application`: `candidateId`, `jobId`.

## Thiết kế chi tiết

### 1. `lib/jobs/match-feed.ts` (hàm thuần)
- `type MatchFeedJob = { id: string; title: string; company: string; skills: string; createdAt: Date | string }`.
- `type RankedJob = { id: string; title: string; company: string; percent: number }`.
- `rankJobMatches(candidateSkillNames: string[], jobs: MatchFeedJob[], opts: { minPercent: number; limit: number; excludeJobIds: string[] }): RankedJob[]`:
  - Với mỗi tin: `m = computeSkillMatch(candidateSkillNames, parseSkillList(job.skills))`.
  - Bỏ nếu `m.total === 0`, `m.percent < opts.minPercent`, hoặc `job.id ∈ excludeJobIds`.
  - Sắp giảm theo `m.percent`; hoà → `createdAt` mới hơn trước (so sánh thời gian). Cắt `opts.limit`.
  - Trả `{ id, title, company, percent: m.percent }`.
  - `candidateSkillNames` rỗng → `[]` (mọi tin total>0 nhưng matched 0 → percent 0 < minPercent → loại hết; vẫn trả [] an toàn).

### 2. `components/dashboard/JobMatchFeed.tsx` (server component)
- Props `{ jobs: RankedJob[] }`. `jobs.length === 0` → `null`.
- Thẻ (kiểu `rounded-2xl border bg-card p-4`, nhất quán dashboard): tiêu đề "💡 Việc khớp cao cho bạn";
  mỗi tin: `<Link href={\`/jobs/${id}\`}>` tên + công ty + badge "**{percent}%** khớp". Stable key = id.

### 3. `app/dashboard/page.tsx` (nhánh CANDIDATE)
- Lấy CV nguồn: `prisma.cV.findFirst({ where: { userId }, orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }], select: { skills: { select: { name: true } } } })` → `skillNames`.
- Lấy tin ứng tuyển: `prisma.application.findMany({ where: { candidateId: userId }, select: { jobId: true } })` → `appliedIds`.
- Lấy tin công khai gần đây có skills: `prisma.jobDescription.findMany({ where: { isPublic: true, NOT: { skills: "" } }, orderBy: { createdAt: "desc" }, take: 50, select: { id, title, company, skills, createdAt } })`.
- `ranked = rankJobMatches(skillNames, jobs, { minPercent: 40, limit: 5, excludeJobIds: appliedIds })`.
- Render `<JobMatchFeed jobs={ranked} />` sau thẻ % hoàn thiện, trước `CandidateStats`/danh sách CV.
- Các truy vấn mới chỉ chạy trong nhánh CANDIDATE (không ảnh hưởng NTD).

### 4. Test (vitest, TDD)
- `rankJobMatches`: sắp theo % giảm; lọc `< minPercent`; loại `total===0` (tin skills không khớp gì/nhiếm) và `excludeJobIds`; tie-break theo `createdAt` mới hơn; tôn trọng `limit`; `candidateSkillNames` rỗng → `[]`.
- `JobMatchFeed` + dashboard wiring verify bằng `npx tsc --noEmit` + `npm run build`.

## Phương án đã cân nhắc
- **A (chọn):** hàm thuần `rankJobMatches` tái dùng engine + thẻ + wiring. Tất định, test được, nền cho 4d.
- B: match lồng trong page — khó test. Loại.
- C: tính sẵn + lưu DB — thừa cho quy mô dashboard. Loại.

## Rủi ro / lưu ý
- Chất lượng phụ thuộc `skills` của tin + kỹ năng CV (tự do). Ngưỡng 40% + loại `total===0` tránh gợi ý rác.
- Lấy 50 tin gần nhất rồi match in-memory: quy mô nhỏ, chấp nhận; nếu dữ liệu lớn về sau cân nhắc lọc sơ bộ SQL.
- Không đổi schema → không `db:push`. Không AI, không chi phí.
