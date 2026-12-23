# Thiết kế: Insight lương theo hồ sơ (#4 — sub-project 4c, cuối)

Ngày: 2026-12-18
Trạng thái: Đã duyệt thiết kế, chờ viết plan

## Mục tiêu

Trợ lý chủ động (phần lương): trên dashboard ứng viên, hiện **mức lương tham khảo** cho ngành
(và cấp bậc) mà ứng viên đang nhắm tới — suy tất định từ các tin họ đã ứng tuyển/đã lưu, dùng lại
dữ liệu & lib lương của `/salaries`. Không AI. Sub-project 4c (cuối) của #4.

## Phạm vi

**Trong phạm vi:** hàm thuần suy ngành/cấp bậc mục tiêu từ tín hiệu + dựng insight lương (tái dùng
`computeSalaryInsights`/`computeSalaryByLevel`); thẻ dashboard; wiring.

**Ngoài phạm vi:** cho chọn ngành thủ công (đã có /salaries để tra cứu); suy từ nội dung CV
(skills/năm kinh nghiệm); AI diễn giải lương (đã có nơi khác); đổi schema.

## Nguyên tắc & quyết định đã chốt

- Tái dùng `lib/salary/insights.ts` (`computeSalaryInsights`, `computeSalaryByLevel`, `median`) — KHÔNG sửa.
- **Suy mục tiêu từ đơn ứng tuyển** (job.category/experienceLevel), **fallback tin đã lưu**; cả hai rỗng → thẻ ẩn.
  Chọn **mode** (xuất hiện nhiều nhất); hoà → theo thứ tự `JOB_CATEGORIES`/`EXPERIENCE_LEVELS` (tất định).
- Dữ liệu lương = tin công khai có lương; ngành mục tiêu không có dữ liệu lương → thẻ ẩn.
- Chỉ role CANDIDATE; không AI; không đổi schema; tính on-the-fly khi render dashboard.

## Nền tảng hiện trạng (đã đọc code)

- `lib/salary/insights.ts`: `median`; `computeSalaryInsights(rows: {category, salaryMin, salaryMax}[]) → CategorySalary[]`
  (mỗi phần tử `{ category, label, sampleSize, medianMin, medianMax }`); `computeSalaryByLevel(rows: {experienceLevel, salaryMin, salaryMax}[]) → SalaryBarRow[]` (`{ label, sampleSize, medianMin, medianMax }`, theo thứ tự EXPERIENCE_LEVELS).
- `lib/jobs/job-categories.ts`: `JOB_CATEGORIES`, `JOB_CATEGORY_LABELS`, `normalizeCategory`, type `JobCategory`.
- `lib/jobs/job-fields.ts`: `EXPERIENCE_LEVELS`, `EXPERIENCE_LEVEL_LABELS`, type `ExperienceLevel`.
- `Application { candidateId, job → { category, experienceLevel } }`; `SavedJob { userId, job }`.
- Dashboard nhánh CANDIDATE đã có các thẻ (completeness, CvSuggestions 4b, JobMatchFeed 4a).

## Thiết kế chi tiết

### 1. `lib/salary/profile-insight.ts` (hàm thuần)
- `type TargetSignal = { category: string | null; experienceLevel: string | null }`.
- `type SalaryTarget = { category: JobCategory | null; level: ExperienceLevel | null }`.
- `inferSalaryTarget(signals: TargetSignal[]): SalaryTarget`:
  - Đếm category hợp lệ (`normalizeCategory(s.category)`, bỏ null) → `category` = mode; hoà → category đứng trước trong `JOB_CATEGORIES`.
  - Đếm level hợp lệ (có trong `EXPERIENCE_LEVELS`) → `level` = mode; hoà → theo thứ tự `EXPERIENCE_LEVELS`.
  - Không có tín hiệu hợp lệ → trường tương ứng `null`.
- `type ProfileSalaryInsight = { categoryLabel: string; overallMedianMin: number | null; overallMedianMax: number | null; overallSample: number; levelLabel: string | null; levelMedianMin: number | null; levelMedianMax: number | null; levelSample: number }`.
- `buildProfileSalaryInsight(target: SalaryTarget, rows: { category: string | null; experienceLevel: string | null; salaryMin: number | null; salaryMax: number | null }[]): ProfileSalaryInsight | null`:
  - `target.category == null` → `null`.
  - Lọc `rows` theo `normalizeCategory(r.category) === target.category`; nếu không có hàng có lương → `null`.
  - Toàn ngành: `computeSalaryInsights(catRows)` → tìm phần tử `category === target.category` → `overallMedian*`/`overallSample`; không có → `null`.
  - Cấp bậc: nếu `target.level != null`, `computeSalaryByLevel(catRows)` → tìm dòng `label === EXPERIENCE_LEVEL_LABELS[target.level]` → `levelLabel`/`levelMedian*`/`levelSample`; không có → các trường level = `null`/`0`.

### 2. `components/dashboard/ProfileSalaryInsight.tsx` (server component)
- Props `{ insight: ProfileSalaryInsight | null }`. `null` → render null.
- Thẻ "💰 Mức lương tham khảo" (kiểu `mb-6 rounded-2xl border bg-card p-4`):
  "Ngành **{categoryLabel}**: trung vị {overallMedianMin}–{overallMedianMax} triệu ({overallSample} tin)"
  (dùng `formatSalary`/triệu như /salaries nếu tiện; nếu min/max null hiển thị phần có). Nếu `levelLabel`:
  dòng "Ở cấp {levelLabel}: {levelMedianMin}–{levelMedianMax} triệu". Link `/salaries` "Xem bảng lương đầy đủ →".

### 3. `app/dashboard/page.tsx` (nhánh CANDIDATE)
- Tín hiệu: `application.findMany({ where: { candidateId }, select: { job: { select: { category: true, experienceLevel: true } } } })` → map `{category, experienceLevel}`; nếu rỗng → `savedJob.findMany({ where: { userId }, select: { job: { select: { category, experienceLevel } } } })`.
- Dữ liệu lương: `jobDescription.findMany({ where: { isPublic: true }, select: { category, experienceLevel, salaryMin, salaryMax } })`.
- `target = inferSalaryTarget(signals)`; `insight = buildProfileSalaryInsight(target, salaryRows)`; render `<ProfileSalaryInsight insight={insight} />` cạnh các thẻ khác (ví dụ sau `JobMatchFeed`).

### 4. Test (vitest, TDD)
- `inferSalaryTarget`: mode category/level đúng; hoà → tất định theo thứ tự hằng; bỏ giá trị không hợp lệ (category lạ, level lạ); rỗng → `{null,null}`.
- `buildProfileSalaryInsight`: category null → null; ngành không có lương → null; ghép `overallMedian*` đúng cho ngành; có/không `target.level` → dòng cấp đúng/` null`; lọc đúng theo ngành (loại hàng ngành khác).

## Phương án đã cân nhắc
- **A (chọn):** suy mục tiêu từ đơn/tin đã lưu + tái dùng salary lib. Tất định, test được, phản ánh ý định thật.
- B: suy từ nội dung CV — mơ hồ, dễ sai. Loại.
- C: dropdown chọn ngành — /salaries đã phục vụ tra cứu thủ công; 4c là "chủ động". Loại (thêm sau nếu cần).

## Rủi ro / lưu ý
- Mẫu nhỏ: ngành mục tiêu ít tin → median kém tin cậy; hiện `sampleSize` để minh bạch; ẩn khi không có dữ liệu.
- Suy mục tiêu chỉ gần đúng (dựa hành vi ứng tuyển/lưu). Chấp nhận cho một thẻ tham khảo.
- Không đổi schema → không `db:push`. Không AI.
