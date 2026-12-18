# Thiết kế: Đẩy thông báo tin khớp cao (#4 — sub-project 4d)

Ngày: 2026-12-18
Trạng thái: Đã duyệt thiết kế, chờ viết plan

## Mục tiêu

Trợ lý nghề nghiệp chủ động **dạng "đẩy"**: định kỳ (cron), khi có tin mới khớp cao với kỹ năng
ứng viên → tạo `Notification` (kèm web-push sẵn có). Tái dùng engine khớp (4a). Hoàn tất #4.

## Phạm vi

**Trong phạm vi:** hàm thuần chọn thông báo cần gửi (tái dùng `rankJobMatches`); cron route tạo
`Notification` cho tin mới khớp cao, có **chống trùng**; thêm lịch cron vào `vercel.json`.

**Ngoài phạm vi:** 4b (nhắc hồ sơ), 4c (insight lương); tuỳ chọn bật/tắt thông báo per-user (mặc
định bật cho mọi ứng viên có CV mặc định); email (chỉ in-app + web-push qua `createNotification`);
đổi schema.

## Nguyên tắc & quyết định đã chốt

- Tái dùng `rankJobMatches` (`lib/jobs/match-feed.ts`, 4a) + `createNotification` (đã kèm web-push).
- **Chống trùng qua `Notification.link`**: không báo lại một tin nếu ứng viên đã có notification link
  `/jobs/{id}` đó (idempotent, chịu cron chạy chồng). KHÔNG đổi schema.
- Ngưỡng **60%** (cao hơn feed 40% vì push xâm nhập hơn), tối đa **3 tin/người/lần**.
- Cron **1 lần/ngày** (`0 1 * * *`), auth `Bearer CRON_SECRET` (như cron hiện có).
- Chỉ ứng viên có **CV mặc định ≥ 1 kỹ năng**; tin xét = công khai, `createdAt ≥ now − 48h`, có skills.
- Không AI, không deps/chi phí mới (CRON_SECRET + VAPID đã cấu hình), không đổi schema.

## Nền tảng hiện trạng (đã đọc code)

- `Notification { userId, message, link, read, createdAt }`; `createNotification(userId, { message, link })`
  tạo row + `revalidateTag` + `sendPushToUser` (web-push). (`lib/notifications/create.ts`)
- Cron mẫu `app/api/cron/interview-reminders/route.ts`: GET, check `authorization === Bearer ${CRON_SECRET}`,
  trả `Response.json({...})`.
- `vercel.json`: `{ "crons": [ { path, schedule } ] }` — đã có interview-reminders.
- `rankJobMatches(candidateSkillNames, jobs, { minPercent, limit, excludeJobIds })` (4a) + `MatchFeedJob`.

## Thiết kế chi tiết

### 1. `lib/jobs/match-alerts.ts` (hàm thuần)
- `type CandidateInput = { userId: string; skillNames: string[]; excludeJobIds: string[] }`.
- `type JobNotification = { userId: string; jobId: string; title: string; percent: number }`.
- `selectJobMatchNotifications(candidates: CandidateInput[], jobs: MatchFeedJob[], opts: { minPercent: number; perUserLimit: number }): JobNotification[]`:
  - Mỗi candidate: `rankJobMatches(c.skillNames, jobs, { minPercent: opts.minPercent, limit: opts.perUserLimit, excludeJobIds: c.excludeJobIds })`;
    map mỗi `RankedJob` → `{ userId: c.userId, jobId: r.id, title: r.title, percent: r.percent }`.
  - Gộp tất cả candidate thành 1 mảng phẳng. Candidate không kỹ năng / không match → không góp mục nào.

### 2. `app/api/cron/job-match-alerts/route.ts` (GET)
- Auth: `const secret = process.env.CRON_SECRET; if (!secret || authHeader !== \`Bearer ${secret}\`) → 401`.
- `jobs`: `prisma.jobDescription.findMany({ where: { isPublic: true, NOT: { skills: "" }, createdAt: { gte: now − 48h } }, select: { id, title, company, skills, createdAt } })`.
  Nếu `jobs.length === 0` → trả `{ sent: 0 }` sớm.
- `candidateUsers`: `prisma.user.findMany({ where: { role: "CANDIDATE" }, select: { id: true, cvs: { orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }], take: 1, select: { skills: { select: { name: true } } } } } })`.
  (Quan hệ `User.cvs` — xác nhận tên quan hệ khi code; nếu khác, truy vấn CV mặc định riêng theo userId.)
- Dựng `CandidateInput[]`: `skillNames` = CV mặc định; **bỏ** candidate không có kỹ năng. `excludeJobIds` =
  tin đã ứng tuyển (`application.findMany where candidateId=user, select jobId`) ∪ jobId suy từ
  notification link `/jobs/{id}` đã có của user (`notification.findMany where userId, link startsWith "/jobs/"`;
  parse id sau tiền tố). Để rẻ: truy vấn applications + notifications theo tập userId một lần, gom theo user.
- `const items = selectJobMatchNotifications(candidates, jobs, { minPercent: 60, perUserLimit: 3 })`.
- Với mỗi item: `await createNotification(item.userId, { message: \`Tin mới khớp ${item.percent}%: "${item.title}"\`, link: \`/jobs/${item.jobId}\` })` (try/catch mỗi mục, lỗi không chặn phần còn lại).
- Trả `Response.json({ sent: items.length })`.

### 3. `vercel.json`
- Thêm vào `crons`: `{ "path": "/api/cron/job-match-alerts", "schedule": "0 1 * * *" }` (giữ entry interview-reminders).

### 4. Test (vitest, TDD)
- `selectJobMatchNotifications`: nhiều candidate → gộp đúng; mỗi candidate lấy top theo % (≤ `perUserLimit`);
  lọc `< minPercent`; loại `excludeJobIds`; candidate `skillNames` rỗng → không góp; tin `total===0` bị loại
  (qua rankJobMatches). Route verify bằng `npx tsc --noEmit` + `npm run build` + chạy tay với `CRON_SECRET`.

## Phương án đã cân nhắc
- **A (chọn):** quyết định trong hàm thuần (tái dùng 4a) + cron mỏng + dedup qua `Notification.link`. Rẻ,
  test được, không schema, không AI, push miễn phí qua `createNotification`.
- B: thêm bảng/field theo dõi đã-báo — migration + phức tạp. Loại.
- C: chỉ cửa sổ thời gian, không dedup bền — trùng/sót khi cron chạy chồng/lỡ. Loại.

## Rủi ro / lưu ý
- Dedup theo link `/jobs/{id}`: nếu feature khác tạo notification link `/jobs/{id}` cho cùng user, ta
  sẽ bỏ qua tin đó — an toàn (không báo 2 lần), chỉ hơi thận trọng. Chấp nhận.
- Fan-out = ứng viên × tin mới (in-memory). Giới hạn bởi cửa sổ 48h + chỉ ứng viên có kỹ năng; quy mô
  hiện tại ổn. Dữ liệu lớn về sau: cân nhắc lọc/sơ loại ở SQL hoặc chạy theo lô.
- Cần `CRON_SECRET` (đã có) + Vercel cron (thêm vào vercel.json). VAPID push đã cấu hình.
- Không đổi schema → không `db:push`.
