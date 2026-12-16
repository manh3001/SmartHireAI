# Thiết kế: Tìm kiếm & lọc việc làm nâng cao (UX lọc + Remote/Hybrid)

Ngày: 2026-12-16
Trạng thái: Đã duyệt thiết kế, chờ viết plan

## Mục tiêu

Nâng trải nghiệm tìm/lọc tin tuyển dụng ở `/jobs` lên ngang các web tuyển dụng thật
(TopCV, ITviec, LinkedIn, Indeed): chọn nhiều giá trị, chip bộ lọc xoá được, sắp xếp,
lọc theo ngày đăng, lọc theo khoảng lương, và bộ lọc **Remote/Hybrid/Onsite**.

Đây là vòng đầu của lộ trình tìm việc. Các vòng sau (KHÔNG thuộc spec này): matching
2 chiều minh bạch (#2), phỏng vấn thử bằng giọng nói (#3), trợ lý nghề nghiệp chủ động (#4).

## Phạm vi

**Trong phạm vi:** multi-select (loại hình / cấp bậc / địa điểm / workMode), chip bộ lọc
đang áp + "Xoá tất cả", sắp xếp (liên quan / mới nhất / lương cao), lọc ngày đăng
(24h / 7 / 30 ngày), khoảng lương min–max, field `workMode` mới + lọc theo nó, bổ sung
workMode vào form đăng/sửa tin và Trợ lý JD AI.

**Ngoài phạm vi (để vòng sau):** skill taxonomy, đồng nghĩa từ khoá (React≈ReactJS),
autocomplete từ khoá, histogram lương, matching %, nhồi filter mới vào saved alert.

## Nền tảng hiện trạng (đã đọc code)

Kiến trúc search raw-SQL tách lớp, giữ nguyên hướng này:
- `lib/jobs/job-sql.ts` — `JobFilterInput`, `appendFilters(input, push, exclude?)`
  (dựng mảng clause WHERE, hỗ trợ `exclude` để facet tự loại chiều của nó), `SEARCH_EXPR`
  (unaccent+lower ghép trường), `makePush`.
- `lib/jobs/search-query.ts` — `buildSearchSql`: có từ khoá → `ORDER BY word_similarity DESC`
  + offset cursor; không từ khoá → keyset `(createdAt,id) DESC`.
- `lib/jobs/facets.ts` — `buildFacetSql(dim, input)` cho `employmentType|experienceLevel|category`.
- `lib/jobs/cursor.ts` — cursor `keyset | offset`, `nextCursorFrom`.
- `lib/jobs/search.ts` — `searchJobs` + `jobFacets` (điều phối).
- `lib/jobs/search-actions.ts` — server action `loadMoreJobs` cho infinite scroll.
- UI: `app/jobs/page.tsx` (form GET → URL state), `components/jobs/JobFilters.tsx`
  (các `<select>` đơn), `components/jobs/JobsBrowser.tsx` (master-detail + "Xem thêm").
- Index: `prisma/search-setup.sql` (GIN trigram trên vùng unaccent, + index `(isPublic,createdAt,id)`).

Chỉ số sức khoẻ hiện tại: ~535 test (vitest), đã dùng Neon + quen `db:push`.

## Thiết kế chi tiết

### 1. Schema (Prisma)
- Thêm `enum WorkMode { ONSITE REMOTE HYBRID }`.
- Thêm `workMode WorkMode?` trên `JobDescription`. Rows cũ = `null` ("không rõ"):
  khi người dùng lọc theo workMode, tin `null` KHÔNG lọt (tránh gán sai).
- Triển khai bằng `npm run db:push` (Neon). Không cần sửa `search-setup.sql`
  (workMode lọc bằng so sánh enum, không qua trigram).

### 2. `JobFilterInput` + `appendFilters` (job-sql.ts)
- Chuyển sang **mảng** cho: `employmentType`, `experienceLevel`, `category`, `location`, `workMode`.
  - Trong một chiều = OR: enum/category dùng `col = ANY($n::"Type"[])`; location dùng
    OR các `location ILIKE '%'||$n||'%'` (location là chuỗi tự do).
  - Giữa các chiều = AND (ghép vào mảng `clauses` như hiện tại).
  - Backward-compat: chấp nhận cả giá trị string đơn (chuẩn hoá về mảng 1 phần tử) để
    không phá các lời gọi cũ.
- Lương: thay `salaryMillions` (ngưỡng) bằng `salaryMinMillions` / `salaryMaxMillions`.
  Điều kiện **giao khoảng** giữa `[salaryMin, salaryMax]` của tin và khoảng yêu cầu
  (xử lý null hai đầu hợp lý: tin thiếu min hoặc max vẫn giao nếu đầu còn lại giao).
- Ngày đăng: `postedWithinDays?: number` → `"createdAt" >= now() - ($n || ' days')::interval`
  (hoặc tính mốc ở JS rồi truyền timestamptz — chọn khi code, miễn tham số hoá an toàn).
- `exclude` mở rộng để nhận thêm `workMode` (phục vụ facet).

### 3. Sort & cursor (search-query.ts, cursor.ts)
- Thêm `sort: "relevance" | "newest" | "salary"`.
  - Mặc định: `relevance` nếu có từ khoá, ngược lại `newest`.
  - `relevance` chỉ hợp lệ khi có từ khoá; nếu không có từ khoá mà xin relevance → rơi về `newest`.
- `ORDER BY`:
  - `newest` → `"createdAt" DESC, id DESC` (keyset như hiện tại).
  - `relevance` → `word_similarity(...) DESC, "createdAt" DESC, id DESC` (offset cursor).
  - `salary` → `"salaryMax" DESC NULLS LAST, "createdAt" DESC, id DESC` (offset cursor).
- Quy tắc cursor gọn: **keyset chỉ cho `newest`; offset cho `relevance` và `salary`.**
  `nextCursorFrom` nhận thêm thông tin sort để chọn đúng chế độ (thay cho cờ `hasTerm` đơn lẻ).

### 4. Facets (facets.ts, search.ts)
- Thêm chiều facet `workMode` (đếm theo giá trị, tự loại chính nó qua `exclude`).
- Thêm đếm cho `location` theo `LOCATION_OPTIONS` (danh sách cố định 4 mục): đếm số tin
  khớp từng location dưới các filter khác (loại chính chiều location).
- `FacetCounts` mở rộng: `{ employmentType, experienceLevel, category, workMode, location }`.

> **Cập nhật khi thực thi (2026-12-16):** facet `location` đã bị **bỏ**. Cột `location`
> là text tự do nên `GROUP BY location` trả chuỗi thô không khớp 4 giá trị cố định
> `LOCATION_OPTIONS` → sẽ vô hiệu hoá nhầm toàn bộ ô địa điểm trong UI. `FacetCounts`
> thực tế = `{ employmentType, experienceLevel, category, workMode }`; nhóm checkbox
> "Địa điểm" hiển thị không kèm số đếm (lọc nhiều địa điểm vẫn chạy). Facet `workMode` giữ nguyên.

### 5. `JobFilters.tsx`
- Type / cấp bậc / địa điểm / workMode → **nhóm checkbox** (multi-select), hiển thị
  số đếm facet, disable mục count = 0 (giữ hành vi hiện có).
- Category: giữ `<select>` đơn (ngành chính).
- Lương: 2 `<select>` min & max từ `SALARY_FILTER_STEPS` (khoảng).
- Thêm `<select>` "Ngày đăng" (Mọi lúc / 24h / 7 ngày / 30 ngày) và submit GET.
- Vẫn `<form method="get">`; checkbox cùng `name` → param lặp lại (Next trả mảng).

### 6. `ActiveFilters.tsx` (component mới) + thanh Sắp xếp
- Nhận filter đã parse, render mỗi giá trị đang bật thành pill có nút ✕ là `<Link>`
  tới URL đã loại riêng giá trị đó; thêm "Xoá tất cả" → `/jobs`. Đặt trên khối kết quả.
- Thanh "Sắp xếp" (`<select>` hoặc link) cạnh tiêu đề kết quả; đổi sort = điều hướng
  URL với param `sort`.

### 7. `app/jobs/page.tsx` + `JobsBrowser.tsx`
- Parse searchParams dạng mảng (Next 16: `searchParams` có thể là `string | string[]`),
  validate từng giá trị theo whitelist (enum/category/location/sort/ngày), bỏ giá trị lạ.
- Dựng `filterInput` mới, truyền xuống `searchJobs`, `jobFacets`, `ActiveFilters`, và
  `JobsBrowser` (prop `searchInput` mang nguyên shape mới; `loadMoreJobs` tự dùng lại).
- `JobsBrowser`/`loadMoreJobs` chỉ cần truyền tiếp `searchInput` — không logic mới.

### 8. Form đăng/sửa tin + Trợ lý JD AI
- Thêm chọn `workMode` (Onsite/Remote/Hybrid, cho phép để trống = null) ở `/jobs/new`
  và chỗ sửa tin; lưu vào `JobDescription.workMode`.
- Trợ lý JD AI (`ai-jd-assistant`): nếu Zod schema sinh JD có suy ra workMode thì map vào;
  nếu không, để trống — KHÔNG bắt buộc, tránh phình scope.
- (Tùy chọn, làm nếu không rắc rối) JSON-LD `JobPosting` ở trang public `/jobs/[id]`:
  thêm `jobLocationType: "TELECOMMUTE"` khi `workMode = REMOTE`.

### 9. Saved alert — GIỮ NGUYÊN (điều chỉnh so với bản nháp)
- `AlertCriteria` / `matchesAlert` / `alertLabel` / `criteriaToQuery` / `criteriaFromFilter`
  hiện là **đơn-giá-trị**. Để zero-risk với alert đã lưu, vòng này **không** mở rộng chúng
  sang multi-select/range/workMode.
- `SaveAlertButton` tiếp tục bắt đúng tập con đơn-giá-trị (term/category/type/level/salary
  ngưỡng). Khi filter là multi-select, `criteriaFromFilter` lấy phần tử đầu / ngưỡng min làm
  đại diện (hoặc bỏ qua nếu chọn nhiều) — chốt cách rút gọn khi viết plan. Không migrate dữ liệu.

### 10. Test (vitest, theo TDD)
Unit (ưu tiên builder thuần, không chạm DB):
- `appendFilters`: multi-select sinh `= ANY(...)` / OR ILIKE đúng; AND giữa các chiều;
  overlap lương (các tổ hợp null); lọc ngày; lọc workMode; backward-compat string đơn.
- `buildSearchSql`: 3 sort sinh `ORDER BY` đúng + chọn đúng chế độ cursor.
- `cursor.nextCursorFrom`: keyset cho newest, offset cho relevance & salary.
- `facets`: facet workMode & location tự loại chiều của nó (`exclude`).
- Parse searchParams: mảng + whitelist, loại giá trị lạ.
Component:
- `ActiveFilters`: render pill đúng, link ✕ loại đúng param, "Xoá tất cả".

## Phương án đã cân nhắc
- **A (chọn):** mở rộng additive builder raw-SQL hiện có. Giữ FTS trigram, tách lớp sạch,
  dễ unit-test.
- B: chuyển sang Prisma query API — vứt relevance SQL đang chạy. Loại.
- C: search engine ngoài (Meilisearch/Typesense/tsvector) — quá tầm, để dành vòng taxonomy. Loại.

## Rủi ro / lưu ý
- "Remote" đang vừa là một mục trong `LOCATION_OPTIONS` (text) vừa sắp thành `workMode`.
  Giữ cả hai: location là chuỗi tự do (ILIKE), workMode là field cấu trúc. Tài liệu hoá để
  tránh nhầm; không ép đồng bộ.
- Offset cursor cho relevance/salary có thể lệch nếu dữ liệu đổi giữa các lần tải thêm —
  chấp nhận được (hành vi hiện tại của nhánh relevance cũng vậy).
- `db:push` field mới trên Neon production cần chạy trước khi deploy bản có lọc workMode.
