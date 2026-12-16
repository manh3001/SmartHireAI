# Thiết kế: Bộ chọn CV cho widget độ khớp (mở rộng #2 — sub-project 2/3)

Ngày: 2026-12-16
Trạng thái: Đã duyệt thiết kế, chờ viết plan

## Mục tiêu

Cho ứng viên **chọn CV nào** để so khớp với tin trên `/jobs/[id]`, thay vì luôn dùng CV mặc định
(người có nhiều CV — ví dụ CV Java, CV Frontend — muốn xem độ khớp theo đúng CV phù hợp).
Sub-project 2/3 của "mở rộng #2". Nhỏ, UX tăng dần; engine & widget giữ nguyên.

## Phạm vi

**Trong phạm vi:** tham số URL `?cv=<id>` trên trang chi tiết tin; dropdown chọn CV (client) điều
hướng theo param; server phân giải CV được chọn (có xác thực chủ sở hữu) với fallback CV mặc định.

**Ngoài phạm vi:** đổi engine/`SkillMatchCard`; chiều NTD; skill gap (sub-project 3/3); nhớ lựa
chọn CV qua các tin (chỉ theo URL hiện tại).

## Nguyên tắc & quyết định đã chốt

- Cơ chế = **tham số URL `?cv`** (hợp server component, deep-link được, không state client phức tạp).
- Dropdown **chỉ hiện khi ứng viên có ≥ 2 CV** (1 CV thì không có gì để chọn).
- Xác thực: `?cv` phải là CV **thuộc ứng viên**; id lạ/không thuộc → **fallback CV mặc định** (không
  rò rỉ CV người khác).
- Không đổi schema, không AI. Chỉ ảnh hưởng nhánh `isCandidate` của `/jobs/[id]`.

## Nền tảng hiện trạng (đã đọc code)

- `app/jobs/[id]/page.tsx`: đã fetch `cvs` (`{id,title}[]`, `updatedAt desc`) cho `EvaluateFromJob`;
  `sourceCv` hiện là CV mặc định (`orderBy [{isDefault desc},{updatedAt desc}]`, `select id + skills.name`);
  `candidateSkillNames`/`skillMatch` tính từ `sourceCv`; `<SkillMatchCard>` + `editHref = sourceCv ? /cv/{id} : /dashboard`.
- Trang KHÔNG nhận `searchParams` hiện tại — sẽ bổ sung.
- `SkillMatchCard` đã tổng quát hoá (dùng chung NTD) — KHÔNG đụng ở sub-project này; picker đặt
  BÊN NGOÀI card.

## Thiết kế chi tiết

### 1. `lib/cv/pick.ts` (hàm thuần)
- `pickCvId(cvParam: string | undefined | null, cvIds: string[]): string | null` — trả `cvParam`
  nếu nó nằm trong `cvIds`; ngược lại `null` (fallback về mặc định). Rỗng/undefined → `null`.

### 2. `components/jobs/CvPicker.tsx` (client component)
- Props `{ jobId: string; cvs: { id: string; title: string }[]; selectedCvId?: string }`.
- `cvs.length < 2` → trả `null` (không render gì).
- `<label htmlFor="cv-picker">So khớp theo CV:</label>` + `<select id="cv-picker" value={selectedCvId}>`
  các option `cvs` (title, hoặc "CV chưa đặt tên" nếu trống). `onChange` →
  `router.push(\`/jobs/${jobId}?cv=${value}\`, { scroll: false })`.

### 3. `app/jobs/[id]/page.tsx`
- Thêm `searchParams: Promise<{ cv?: string }>`; `const { cv } = await searchParams`.
- `const selectedCvId = pickCvId(cv, cvs.map((c) => c.id));`
- Phân giải CV nguồn:
  - nếu `selectedCvId` != null → `sourceCv = cvs`-tương-ứng nhưng cần `skills`; truy vấn
    `prisma.cV.findFirst({ where: { id: selectedCvId, userId }, select: { id, skills.name } })`.
  - ngược lại → truy vấn mặc định hiện tại (`isDefault desc, updatedAt desc`).
  (Giữ 1 biến `sourceCv` như cũ; `candidateSkillNames`/`skillMatch`/`editHref` không đổi logic.)
- Trong khối `isCandidate`, render `<CvPicker jobId={job.id} cvs={cvs} selectedCvId={sourceCv?.id} />`
  ngay TRÊN `<SkillMatchCard>`.

### 4. Test (vitest, TDD)
- `pickCvId`: `cv` hợp lệ (có trong cvIds) → trả đúng id; `cv` không trong list → `null`; `undefined`/`null`/
  chuỗi rỗng → `null`; `cvIds` rỗng → `null`.
- `CvPicker` (ẩn khi <2 CV, điều hướng) verify bằng `npx tsc --noEmit` (không có React testing lib).

## Phương án đã cân nhắc
- **A (chọn):** tham số URL `?cv` + `<select>` điều hướng + phân giải ở server. Sạch với RSC,
  deep-link, không state thừa.
- B: state client + action tính lại match — nhiều mảnh, không chia sẻ link. Loại.
- C: luôn hiện picker (kể cả 1 CV) — thừa. Loại.

## Rủi ro / lưu ý
- Phải xác thực `?cv` thuộc ứng viên (truy vấn kèm `userId`) — tránh soi kỹ năng CV người khác.
- Trang chi tiết tin là public; `?cv` chỉ có tác dụng ở nhánh `isCandidate`, non-candidate bỏ qua.
- Không đổi schema → không `db:push`.
