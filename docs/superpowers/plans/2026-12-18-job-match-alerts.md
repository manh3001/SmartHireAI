# Job Match Alerts (push) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Cron định kỳ tạo Notification (kèm web-push) cho ứng viên khi có tin mới khớp cao với kỹ năng họ, chống trùng, tái dùng engine khớp (4a).

**Architecture:** Hàm thuần `selectJobMatchNotifications` (dùng `rankJobMatches`) quyết định danh sách thông báo; cron route mỏng lấy dữ liệu + `createNotification`; dedup qua `Notification.link`. Không AI, không đổi schema.

**Tech Stack:** Next.js 16 (route handler), Prisma 6, TypeScript, vitest, Vercel cron.

## Global Constraints

- Tái dùng `rankJobMatches` (`lib/jobs/match-feed.ts`) + `createNotification` (`lib/notifications/create.ts`, đã kèm web-push). KHÔNG đổi schema/engine.
- Chống trùng qua `Notification.link` (`/jobs/{id}`): không báo lại tin ứng viên đã có notification link đó. KHÔNG dùng field/bảng mới.
- Ngưỡng **60**, tối đa **3 tin/người/lần**; cron **1 lần/ngày** `0 1 * * *`; auth `Bearer ${process.env.CRON_SECRET}` (như cron hiện có).
- Chỉ ứng viên (role CANDIDATE) có CV mặc định ≥1 kỹ năng; tin xét = `isPublic`, `skills != ""`, `createdAt ≥ now − 48h`.
- KHÔNG AI, KHÔNG deps/chi phí mới (CRON_SECRET + VAPID đã có), KHÔNG `db:push`. Test co-located `lib/jobs/__tests__/`.
- Kết thúc: `npx tsc --noEmit` 0 + `npm test` xanh + `npm run build` OK.

---

### Task 1: `lib/jobs/match-alerts.ts` — chọn thông báo cần gửi

**Files:**
- Create: `lib/jobs/match-alerts.ts`
- Test: `lib/jobs/__tests__/match-alerts.test.ts`

**Interfaces:**
- Consumes: `rankJobMatches`, `type MatchFeedJob` (`./match-feed`).
- Produces: `type CandidateInput = { userId: string; skillNames: string[]; excludeJobIds: string[] }`; `type JobNotification = { userId: string; jobId: string; title: string; percent: number }`; `selectJobMatchNotifications(candidates: CandidateInput[], jobs: MatchFeedJob[], opts: { minPercent: number; perUserLimit: number }): JobNotification[]`.

- [ ] **Step 1: Viết test thất bại `lib/jobs/__tests__/match-alerts.test.ts`**

```ts
import { describe, it, expect } from "vitest";
import { selectJobMatchNotifications } from "../match-alerts";
import type { MatchFeedJob } from "../match-feed";

function job(id: string, skills: string, createdAt = "2026-01-01"): MatchFeedJob {
  return { id, title: `Job ${id}`, company: `Co ${id}`, skills, createdAt };
}
const jobs: MatchFeedJob[] = [
  job("X", "React, Node.js"), // vs [React,Node.js] = 100
  job("Y", "React, Go, Rust, Docker"), // = 25
  job("Z", "React, Node.js, TypeScript, Docker"), // vs [React,Node.js] = 50
];

describe("selectJobMatchNotifications", () => {
  it("moi ung vien lay top >= nguong, gop phang", () => {
    const r = selectJobMatchNotifications(
      [{ userId: "u1", skillNames: ["React", "Node.js"], excludeJobIds: [] }],
      jobs,
      { minPercent: 60, perUserLimit: 3 },
    );
    expect(r).toEqual([{ userId: "u1", jobId: "X", title: "Job X", percent: 100 }]);
  });
  it("loai excludeJobIds (applied/da bao)", () => {
    const r = selectJobMatchNotifications(
      [{ userId: "u1", skillNames: ["React", "Node.js"], excludeJobIds: ["X"] }],
      jobs,
      { minPercent: 40, perUserLimit: 3 },
    );
    // X loai; Z=50 >=40 con lai
    expect(r.map((x) => x.jobId)).toEqual(["Z"]);
  });
  it("ton trong perUserLimit", () => {
    const r = selectJobMatchNotifications(
      [{ userId: "u1", skillNames: ["React", "Node.js"], excludeJobIds: [] }],
      jobs,
      { minPercent: 40, perUserLimit: 1 },
    );
    expect(r.map((x) => x.jobId)).toEqual(["X"]); // top 1 theo %
  });
  it("gop nhieu ung vien", () => {
    const r = selectJobMatchNotifications(
      [
        { userId: "u1", skillNames: ["React", "Node.js"], excludeJobIds: [] },
        { userId: "u2", skillNames: ["React", "Node.js"], excludeJobIds: ["X", "Z"] },
      ],
      jobs,
      { minPercent: 60, perUserLimit: 3 },
    );
    expect(r).toEqual([{ userId: "u1", jobId: "X", title: "Job X", percent: 100 }]);
  });
  it("ung vien khong ky nang -> khong gop", () => {
    const r = selectJobMatchNotifications(
      [{ userId: "u1", skillNames: [], excludeJobIds: [] }],
      jobs,
      { minPercent: 60, perUserLimit: 3 },
    );
    expect(r).toEqual([]);
  });
});
```

- [ ] **Step 2: Chạy test để xác nhận fail**

Run: `npm test -- jobs/__tests__/match-alerts`
Expected: FAIL (module chưa tồn tại).

- [ ] **Step 3: Tạo `lib/jobs/match-alerts.ts`**

```ts
import { rankJobMatches, type MatchFeedJob } from "./match-feed";

export type CandidateInput = { userId: string; skillNames: string[]; excludeJobIds: string[] };
export type JobNotification = { userId: string; jobId: string; title: string; percent: number };

// Với mỗi ứng viên, chọn top tin khớp (>= ngưỡng, loại excludeJobIds) rồi gộp phẳng thành danh sách thông báo.
export function selectJobMatchNotifications(
  candidates: CandidateInput[],
  jobs: MatchFeedJob[],
  opts: { minPercent: number; perUserLimit: number },
): JobNotification[] {
  const out: JobNotification[] = [];
  for (const c of candidates) {
    const ranked = rankJobMatches(c.skillNames, jobs, {
      minPercent: opts.minPercent,
      limit: opts.perUserLimit,
      excludeJobIds: c.excludeJobIds,
    });
    for (const r of ranked) {
      out.push({ userId: c.userId, jobId: r.id, title: r.title, percent: r.percent });
    }
  }
  return out;
}
```

- [ ] **Step 4: Chạy test**

Run: `npm test -- jobs/__tests__/match-alerts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/jobs/match-alerts.ts lib/jobs/__tests__/match-alerts.test.ts
git commit -m "feat(jobs): selectJobMatchNotifications chon tin khop cao de bao"
```

---

### Task 2: Cron route `/api/cron/job-match-alerts` + lịch Vercel

**Files:**
- Create: `app/api/cron/job-match-alerts/route.ts`
- Modify: `vercel.json`

**Interfaces:**
- Consumes: `selectJobMatchNotifications`, `type CandidateInput` (Task 1); `type MatchFeedJob` (match-feed); `createNotification`; `prisma`.

- [ ] **Step 1: Tạo `app/api/cron/job-match-alerts/route.ts`**

```ts
import prisma from "@/lib/db/prisma";
import { createNotification } from "@/lib/notifications/create";
import { selectJobMatchNotifications, type CandidateInput } from "@/lib/jobs/match-alerts";
import type { MatchFeedJob } from "@/lib/jobs/match-feed";

const WINDOW_MS = 48 * 60 * 60 * 1000;
const JOB_LINK_PREFIX = "/jobs/";

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const authHeader = req.headers.get("authorization");
  if (!secret || authHeader !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 });
  }

  const since = new Date(Date.now() - WINDOW_MS);
  const jobs = await prisma.jobDescription.findMany({
    where: { isPublic: true, NOT: { skills: "" }, createdAt: { gte: since } },
    select: { id: true, title: true, company: true, skills: true, createdAt: true },
  });
  if (jobs.length === 0) return Response.json({ sent: 0 });

  const users = await prisma.user.findMany({
    where: { role: "CANDIDATE" },
    select: {
      id: true,
      cvs: {
        orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }],
        take: 1,
        select: { skills: { select: { name: true } } },
      },
    },
  });

  const candidates: CandidateInput[] = [];
  for (const u of users) {
    const skillNames = u.cvs[0]?.skills.map((s) => s.name) ?? [];
    if (skillNames.length === 0) continue;
    const [applied, notified] = await Promise.all([
      prisma.application.findMany({ where: { candidateId: u.id }, select: { jobId: true } }),
      prisma.notification.findMany({
        where: { userId: u.id, link: { startsWith: JOB_LINK_PREFIX } },
        select: { link: true },
      }),
    ]);
    const excludeJobIds = [
      ...applied.map((a) => a.jobId),
      ...notified.map((n) => n.link.slice(JOB_LINK_PREFIX.length)),
    ];
    candidates.push({ userId: u.id, skillNames, excludeJobIds });
  }

  const items = selectJobMatchNotifications(candidates, jobs as MatchFeedJob[], {
    minPercent: 60,
    perUserLimit: 3,
  });

  let sent = 0;
  for (const item of items) {
    try {
      await createNotification(item.userId, {
        message: `Tin mới khớp ${item.percent}%: "${item.title}"`,
        link: `/jobs/${item.jobId}`,
      });
      sent++;
    } catch {
      // lỗi 1 mục không chặn phần còn lại
    }
  }

  return Response.json({ sent });
}
```

- [ ] **Step 2: Thêm lịch cron vào `vercel.json`**

Thay nội dung `vercel.json` thành:
```json
{
  "crons": [
    {
      "path": "/api/cron/interview-reminders",
      "schedule": "0 * * * *"
    },
    {
      "path": "/api/cron/job-match-alerts",
      "schedule": "0 1 * * *"
    }
  ]
}
```

- [ ] **Step 3: Kiểm biên dịch + test + build**

Run: `npx tsc --noEmit` → 0 lỗi.
Run: `npm test` → toàn bộ xanh (match-alerts test mới xanh).
Run: `npm run build` → thành công (route `/api/cron/job-match-alerts` build sạch).

- [ ] **Step 4: Smoke thủ công (ghi chú — cần CRON_SECRET)**

Chạy `npm run dev`; gọi `GET /api/cron/job-match-alerts` với header `Authorization: Bearer <CRON_SECRET>` → trả `{ sent: N }`. Ứng viên có CV mặc định khai kỹ năng + có tin mới ≤48h khớp ≥60% (chưa ứng tuyển, chưa từng được báo) → nhận thông báo (chuông + web-push). Gọi lại lần 2 → `sent` giảm (đã báo, không trùng). Thiếu/ sai secret → 401.

- [ ] **Step 5: Commit**

```bash
git add "app/api/cron/job-match-alerts/route.ts" vercel.json
git commit -m "feat(jobs): cron day thong bao tin khop cao + lich vercel"
```

---

## Self-Review

- **Spec coverage:** §1 `selectJobMatchNotifications`→Task1; §2 cron route (auth, tin 48h, ứng viên có kỹ năng, dedup applied+notified-link, createNotification)→Task2 Step1; §3 vercel.json→Task2 Step2; §4 test→Task1 (route verify tsc/build/manual). Đủ.
- **Placeholder scan:** mọi step có code/câu lệnh thật; không TODO.
- **Type consistency:** `CandidateInput`/`JobNotification`/`selectJobMatchNotifications(candidates, jobs, {minPercent,perUserLimit})` (Task1) dùng đúng ở Task2; `MatchFeedJob` từ match-feed; `createNotification(userId, {message, link})` khớp chữ ký thật; `prisma.user … cvs` khớp quan hệ `User.cvs` (đã xác nhận schema). Dedup: link `/jobs/{id}` ↔ `JOB_LINK_PREFIX` + `slice`.
- **Thứ tự:** Task1 (pure) → Task2 (route dùng nó). Đúng.
