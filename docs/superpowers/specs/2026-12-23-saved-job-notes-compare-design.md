# Design: Notes on saved jobs and job comparison

Date: 2026-12-23
Status: Approved

## Goal

Candidates can keep a private note on each saved job, and compare two or three saved jobs side by side.

## Notes

- Each saved job has one note of up to 1,000 characters, edited on `/jobs/saved`.
- Only the candidate who wrote the note can read it. Every query filters on `userId`.
- Removing a saved job deletes its note. If there is a note, the server refuses the first request and the button asks for confirmation. This covers every save button without loading notes on every page.

## Comparison

- Candidates tick two or three jobs on `/jobs/saved` and open `/jobs/saved/compare?ids=a,b,c`.
- The table shows company, salary, location, work mode, employment type, level, skills and the note. Missing details read "Không ghi". No job is marked as best, because that depends on the candidate.
- Skills found in the default CV are ticked, using the existing skill matching and no AI.
- Only jobs the candidate has saved are shown. With fewer than two, the page returns to the saved list.
- On phones the table scrolls inside its own frame and the row names stay in place.

## Data

`SavedJob` gains `note String @default("")`. The column must exist in production before this version is deployed, because saving a job reads every column back.

## Components

| Unit | Responsibility |
|---|---|
| `lib/jobs/saved-actions.ts` | `toggleSaveJob` with the note check; `saveJobNote`. |
| `lib/jobs/compare.ts` | Limits, and reading and building the comparison URL. |
| `components/jobs/SavedJobsList.tsx` | Saved jobs with selection. |
| `components/jobs/SavedJobNote.tsx` | Note editor. |
| `components/jobs/JobCompareTable.tsx` | Comparison table. |
| `app/jobs/saved/compare/page.tsx` | Loads the selected saved jobs. |

## Testing

- Unit: note limits and ownership, the confirmation rule, URL parsing, and the table.
- E2E: write a note, cancel and confirm removal, compare jobs, and check that another candidate cannot read the note.

## Out of scope

Application deadlines, labels, and sharing a comparison.
