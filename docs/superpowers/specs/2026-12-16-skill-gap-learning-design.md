# Thiết kế: Skill gap → gợi ý học (mở rộng #2 — sub-project 3/3)

Ngày: 2026-12-16
Trạng thái: Đã duyệt thiết kế, chờ viết plan

## Mục tiêu

Biến các kỹ năng **thiếu** (`skillMatch.missing`) của ứng viên trên `/jobs/[id]` thành **gợi ý
tài nguyên học** — giúp ứng viên biết cần bổ sung gì và học ở đâu. Nguồn tài nguyên **curated +
fallback tìm kiếm tất định** (không AI, không link bịa). Sub-project cuối (3/3) của "mở rộng #2".

## Phạm vi

**Trong phạm vi:** bảng tài nguyên curated theo canonical key + fallback link tìm kiếm; component
hiển thị "Kỹ năng nên bổ sung" dưới widget độ khớp ở `/jobs/[id]`, chỉ cho CANDIDATE đã có kỹ năng.

**Ngoài phạm vi:** AI sinh gợi ý; lộ trình học nhiều bước/tiến độ; lưu DB; chiều NTD; hiển thị khi
CV trống kỹ năng (widget đã nhắc "Cập nhật CV" ở trường hợp đó).

## Nguyên tắc & quyết định đã chốt

- Nguồn = **curated map** (tự soạn, ~15–25 kỹ năng top) + **fallback tất định** (URL tìm kiếm dựng
  từ tên kỹ năng) → luôn có ≥1 link, phủ 100%, không AI, không link bịa.
- Key của map = `canonicalizeSkill(...).key` (khớp taxonomy #2) → "React"/"ReactJS"/"react.js" cùng tài nguyên.
- Chỉ hiện khi `skillMatch.missing.length > 0` VÀ ứng viên có kỹ năng (`candidateSkillNames.length > 0`).
- Không đổi schema, không AI, tái dùng `skillMatch.missing` sẵn có.

## Nền tảng hiện trạng (đã đọc code)

- `lib/skills/taxonomy.ts`: `canonicalizeSkill(raw) → { key, label }` (dùng để tra map).
- `lib/skills/match.ts`: `computeSkillMatch` trả `missing: string[]` (nhãn theo cách viết của tin).
- `app/jobs/[id]/page.tsx` (nhánh `isCandidate`): đã có `skillMatch` + `candidateSkillNames` +
  `<SkillMatchCard>`. Chèn component mới ngay dưới card.

## Thiết kế chi tiết

### 1. `lib/skills/learning.ts` (hàm thuần)
- `type LearningResource = { label: string; url: string }`.
- `LEARNING_RESOURCES: Record<string, LearningResource[]>` — key = canonical key (vd `react`,
  `typescript`, `node.js`, `python`, `docker`, `kubernetes`, `sql`, `postgresql`, `aws`, `git`,
  `javascript`, `go`, `java`, `graphql`, `rest api`…). Mỗi kỹ năng 1–3 link chất lượng (docs chính
  thức + 1 roadmap/khoá). Giá trị soạn tay khi code.
- `learningResourcesFor(skillLabel: string): LearningResource[]`:
  - `key = canonicalizeSkill(skillLabel).key`; nếu `LEARNING_RESOURCES[key]` tồn tại → trả nó;
  - ngược lại → fallback tất định, dùng `canonicalizeSkill(skillLabel).label` (nhãn đẹp) dựng:
    `[{ label: "Tìm khoá học", url: "https://www.google.com/search?q=" + encodeURIComponent("học " + label) },
      { label: "Video hướng dẫn", url: "https://www.youtube.com/results?search_query=" + encodeURIComponent(label + " tutorial") }]`.
  - Luôn trả mảng không rỗng.

### 2. `components/jobs/SkillGap.tsx` (server component)
- Props `{ missing: string[] }`. `missing.length === 0` → `null`.
- Khối "Kỹ năng nên bổ sung" (cùng kiểu card `mt-6 rounded-2xl border bg-card p-4` như widget):
  mỗi kỹ năng một dòng — tên (đậm) + các link `learningResourcesFor(skill)` (`<a target="_blank"
  rel="noopener noreferrer">`). Stable key theo tên kỹ năng.

### 3. `app/jobs/[id]/page.tsx` (chỉ CANDIDATE)
- Import `SkillGap`. Trong khối `isCandidate`, **ngay sau `<SkillMatchCard …/>`**, render:
  `{candidateSkillNames.length > 0 && <SkillGap missing={skillMatch.missing} />}`.
- Không đổi gì khác (engine, widget, CvPicker, NTD).

### 4. Test (vitest, TDD)
- `learningResourcesFor`: kỹ năng curated (vd "React" và "ReactJS" → cùng list curated, ≥1 link);
  kỹ năng lạ ("Blah Framework") → fallback: 2 link, URL Google + YouTube chứa tên đã encode; luôn
  trả mảng không rỗng; alias khác hoa/thường vẫn trúng curated.
- `SkillGap` (ẩn khi missing rỗng) verify bằng `npx tsc --noEmit`.

## Phương án đã cân nhắc
- **A (chọn):** curated map + fallback tìm kiếm tất định. Không AI, không link bịa, phủ 100%, hợp
  tinh thần #2; chất lượng cao cho kỹ năng top.
- B: AI (Gemini) sinh gợi ý — phủ rộng nhưng có thể bịa link hỏng, ngược "không AI đoán", cần rate-limit. Loại.
- C: chỉ fallback tìm kiếm — đơn giản nhưng không có khuyến nghị chọn lọc. Loại.

## Rủi ro / lưu ý
- Fallback là URL tìm kiếm (Google/YouTube) — hợp lệ, không bịa nội dung; chấp nhận chất lượng
  thấp hơn link curated cho kỹ năng hiếm.
- Curated map tĩnh trong code → mở rộng bằng cách thêm mục (giống taxonomy). Link curated cần là
  URL ổn định (docs chính thức), tránh link dễ chết.
- Không đổi schema → không `db:push`.
