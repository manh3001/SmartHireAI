# Thiết kế: Độ khớp kỹ năng minh bạch (matching 1 chiều — ứng viên)

Ngày: 2026-12-16
Trạng thái: Đã duyệt thiết kế, chờ viết plan

## Mục tiêu

Hiển thị cho **ứng viên** mức độ khớp kỹ năng giữa CV của họ và một tin tuyển dụng, theo
cách **tất định & minh bạch** ("Khớp X/Y kỹ năng" + danh sách kỹ năng khớp/thiếu) dựa trên
**skill taxonomy curated** — KHÔNG dùng AI đoán. Đây là vòng #2 của lộ trình nâng tìm việc
([[job-search-roadmap]]), làm nền cho chiều NTD và "skill gap → lộ trình học" ở các vòng sau.

## Phạm vi

**Trong phạm vi:** skill taxonomy (chuẩn hoá + đồng nghĩa) trong code; engine khớp tất định
(hàm thuần); widget "độ khớp" trên trang chi tiết tin `/jobs/[id]` CHỈ cho role CANDIDATE,
lấy kỹ năng từ CV mặc định.

**Ngoài phạm vi (vòng sau):** chiều NTD (khớp trên danh sách ứng viên), skill gap → lộ trình
học, bộ chọn CV (dropdown), lưu canonical vào DB, hiển thị trên listing `/jobs` (đã bỏ ở vòng
hot-jobs — không khôi phục), khớp theo cấp độ (level) kỹ năng.

## Nguyên tắc & quyết định đã chốt

- **Không AI khi khớp; không đổi schema; tính on-the-fly** (tập kỹ năng nhỏ, rẻ).
- **Taxonomy để trong code** (giống `lib/jobs/job-categories.ts`, `locations.ts`) — không bảng DB.
- **Nguồn kỹ năng ứng viên:** CV `isDefault` của họ; nếu không có CV nào `isDefault`, fallback
  CV cập nhật gần nhất; nếu ứng viên không có CV hoặc CV không có kỹ năng → widget hiện lời nhắc.
- **Nguồn yêu cầu của tin:** chuỗi tự do `JobDescription.skills`; tin trống skills → ẩn widget.
- **Điểm khớp (1 chiều, phía ứng viên):** mẫu số = số kỹ năng (canonical) tin yêu cầu;
  tử số = số kỹ năng tin yêu cầu mà ứng viên đáp ứng. "Bạn đáp ứng X/Y yêu cầu."

## Nền tảng hiện trạng (đã đọc code)

- `app/jobs/[id]/page.tsx`: đã `select` `job.skills`; đã tính `isCandidate`; đã truy vấn `cvs`
  (id, title) cho `EvaluateFromJob`. Widget mới đặt trong khối `isCandidate`, cạnh `EvaluateFromJob`.
- `Skill` model: `{ cvId, name, level, order }` — `name` tự do. `CV.isDefault: Boolean`.
- `JobDescription.skills: String` (tự do, do form/Trợ lý JD điền).
- Có sẵn feature AI `Evaluation` (overallScore/matchedKeywords…) — GIỮ NGUYÊN, độc lập; widget
  mới là lớp tất định riêng, không trộn.

## Thiết kế chi tiết

### 1. `lib/skills/taxonomy.ts` (hàm thuần)
- `SKILL_ALIASES: Record<string, string>` — map **alias đã chuẩn hoá → canonical** (seed tập IT).
  Ví dụ: `reactjs`/`react.js`/`react js` → `React`; `nodejs`/`node js` → `Node.js`;
  `js` → `JavaScript`; `ts` → `TypeScript`; `k8s` → `Kubernetes`; `postgres`/`psql` → `PostgreSQL`;
  `nextjs` → `Next.js`. (Seed vừa đủ ~40–60 mục phổ biến; mở rộng sau bằng cách thêm vào map.)
- `canonicalizeSkill(raw: string): string` — chuẩn hoá: lowercase, trim, gộp khoảng trắng, bỏ dấu
  câu thừa ở rìa; tra `SKILL_ALIASES`; nếu trúng → trả canonical; nếu KHÔNG → trả lại token đã
  chuẩn hoá (fallback — kỹ năng ngoài taxonomy vẫn khớp nếu hai bên viết giống nhau sau chuẩn hoá).
- Khoá so khớp là **dạng chuẩn hoá của canonical** (để alias và fallback cùng không gian). Giữ
  một `displayOf(canonicalKey)` trả nhãn hiển thị đẹp cho các canonical đã biết; token fallback
  hiển thị nguyên bản người dùng nhập (giữ lần xuất hiện đầu).

### 2. `lib/skills/match.ts` (hàm thuần)
- `parseSkillList(raw: string): string[]` — tách theo `,` `;` `/` `|` xuống dòng và bullet
  (`•`, `-` đầu dòng); trim; bỏ rỗng; dedup theo canonical (giữ lần xuất hiện đầu để hiển thị).
- `computeSkillMatch(candidate: string[], jobRequired: string[]): SkillMatch` với
  `SkillMatch = { matched: string[]; missing: string[]; total: number; percent: number }`:
  - canonical hoá cả hai danh sách;
  - `matched` = kỹ năng tin yêu cầu mà ứng viên có (giao), nhãn hiển thị theo tin;
  - `missing` = kỹ năng tin yêu cầu ứng viên chưa có;
  - `total` = số canonical duy nhất tin yêu cầu; `percent = total ? round(matched/total*100) : 0`;
  - `jobRequired` rỗng → `{ matched: [], missing: [], total: 0, percent: 0 }` (UI tự ẩn).

### 3. `components/jobs/SkillMatch.tsx` (server component, presentational)
- Nhận `{ match: SkillMatch; hasCandidateSkills: boolean }`.
- `match.total === 0` → trả `null` (tin không khai kỹ năng).
- `!hasCandidateSkills` → hộp nhắc "Thêm kỹ năng vào CV để xem độ khớp" + link tới trình sửa CV.
- Ngược lại: tiêu đề "Khớp **X/Y** kỹ năng (**NN%**)"; chip kỹ năng **khớp** (✓, nền xanh nhạt)
  và kỹ năng **thiếu** (mờ). Không dùng màu-theo-ngưỡng ở vòng này (giữ đơn giản).

### 4. `app/jobs/[id]/page.tsx` (chỉ CANDIDATE)
- Trong nhánh `isCandidate`, truy vấn CV nguồn: `isDefault: true` của user; nếu không có, CV
  `updatedAt` mới nhất; `select` `skills: { select: { name: true } }`.
- `candidateSkillNames = cv?.skills.map(s => s.name) ?? []`;
  `match = computeSkillMatch(candidateSkillNames, parseSkillList(job.skills))`.
- Render `<SkillMatch match={match} hasCandidateSkills={candidateSkillNames.length > 0} />`
  ngay trên/dưới `EvaluateFromJob`. Không đụng view public / NTD / owner.

### 5. Test (vitest, TDD) — ưu tiên hàm thuần
- `canonicalizeSkill`: alias trúng (React/ReactJS/react.js → cùng canonical), hoa/thường, khoảng
  trắng thừa, dấu câu rìa, token ngoài taxonomy → fallback chuẩn hoá ổn định.
- `parseSkillList`: nhiều dấu phân tách, bullet, xuống dòng; dedup theo canonical; bỏ rỗng.
- `computeSkillMatch`: giao/thiếu đúng; `total`/`percent` (làm tròn) đúng; JD rỗng → total 0;
  ứng viên rỗng → matched rỗng, missing = toàn bộ; fallback khớp khi trùng chính tả ngoài taxonomy;
  canonical trùng chỉ tính 1 lần.

## Phương án đã cân nhắc
- **A (chọn):** taxonomy + matcher hàm thuần trong `lib/skills/*`, tính ở server khi render
  `/jobs/[id]`, hiển thị qua 1 component. Tất định, test đầy đủ, không migration, engine tái dùng
  cho chiều NTD sau.
- B: lưu canonical vào DB (bảng/cột) + tính sẵn — thừa cho tập nhỏ, thêm migration/đồng bộ. Loại.
- C: nhúng vào feature Evaluation AI — trộn tất định với AI đoán, ngược mục tiêu minh bạch. Loại.

## Rủi ro / lưu ý
- Taxonomy curated sẽ không phủ hết; fallback chuẩn-hoá-exact giữ cho kỹ năng lạ vẫn khớp khi
  hai bên viết giống nhau. Chấp nhận thiếu đồng nghĩa hiếm ở vòng này; mở rộng map dần.
- `JobDescription.skills` tự do, chất lượng phụ thuộc người đăng; nếu tin không khai → ẩn widget
  (không bịa). Không suy ra kỹ năng từ `rawText` ở vòng này (tránh quay về "đoán").
- Không đổi schema → không cần `db:push`.
