# Design: Edit a posted job, with AI improvement

Date: 2026-12-23
Status: Approved

## Goal

Recruiters can edit a job they have posted, and ask AI for a clearer version of the description. Nothing is published until they save.

## User flow

1. The owner opens `/jobs/[id]/edit` from the "Sửa" link on the dashboard or the job page. The form is prefilled.
2. "Cải thiện bằng AI" sends the current form content. The result shows the current and proposed descriptions side by side, a list of changes, and a list of missing information.
3. "Áp dụng" copies the proposal into the form. "Bỏ qua" discards it.
4. "Lưu thay đổi" saves the job and opens its page.

## Rules

- AI must not invent facts such as salary, benefits or requirements. Gaps go in the missing information list.
- AI proposes the description only. Every other field stays as entered.
- Only the owner can edit. The page returns 404 for other recruiters, and the update query filters on `userId`.
- AI calls use the existing `ai` rate limit (20 per hour per user).
- Saving does not notify job alerts again. Existing AI scores stay, because they were computed against the earlier text.
- Validation and AI errors appear in the form without losing input.

## Components

| Unit | Responsibility |
|---|---|
| `lib/jobs/job-form.ts` | Parse `FormData` with `jobSchema`; build form values from a job. Shared by create, update and improve. |
| `lib/jobs/actions.ts` | `createJobDescription` and `updateJobDescription` return an error or redirect. |
| `lib/jobs/ai-actions.ts` | `improveJobDescription`: role check, validation, rate limit, AI call. |
| `lib/ai/jd-improve.ts` | Prompt, schema and request for the improvement. |
| `components/jobs/JobForm.tsx` | Form shared by the create and edit pages. |
| `components/jobs/JdImprovePanel.tsx` | Shows the proposal and the apply and dismiss buttons. |
| `lib/seo/json-ld.ts` | Serialize JSON-LD safely for a `<script>` element. |

## Included security fix

JSON-LD was written with plain `JSON.stringify`, so a job description containing `</script>` could inject HTML into the public job page. The serializer escapes `<`.

## Testing

- Unit: form parsing, exact salary round trip, ownership in the update query, AI action errors, prompt content, JSON-LD escaping, and the apply and dismiss flow in the form.
- E2E: the owner edits a job; another recruiter gets 404; a hostile description does not inject HTML.

## Out of scope

Edit history, per-line diff highlighting, re-scoring applications, and changing other fields with AI.
