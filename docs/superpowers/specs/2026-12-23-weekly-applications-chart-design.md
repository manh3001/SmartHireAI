# Design: Weekly applications chart

Date: 2026-12-23
Status: Approved

## Goal

Recruiters see on their dashboard how many applications they receive each week, and whether interest is rising or falling.

## What it shows

- One column per week for the last 12 weeks, including weeks with no applications. The current week is lighter because it is not over yet.
- The number of applications in the last 7 days, compared with the 7 days before. Comparing calendar weeks would make every unfinished week look like a drop.
- The week range and count on hover, tap and keyboard focus, and the same numbers in a table that can be opened.
- A short message instead of the chart when there were no applications in the 12 weeks.

## Rules

- Weeks start on Monday in Vietnam time (UTC+7, no daylight saving), whatever the server time zone.
- Every application to the recruiter's jobs counts, including withdrawn and rejected ones. Applications to deleted jobs are gone with the job.

## Components

| Unit | Responsibility |
|---|---|
| `lib/dashboard/weekly-applications.ts` | Pure date and counting logic. |
| `lib/dashboard/weekly-applications-data.ts` | Loads application dates for one recruiter. |
| `components/dashboard/WeeklyApplicationsChart.tsx` | Draws the chart and table with HTML and CSS; no client JavaScript or chart library. |
| `components/dashboard/WeeklyApplications.tsx` | Loads the data and renders the chart, streamed on the dashboard. |

## Testing

- Unit: week boundaries in Vietnam time, empty weeks, the 7-day comparison, axis rounding, and rendering.
- E2E: counts for one recruiter only, details on keyboard focus, and the table.

## Out of scope

Filtering by job, changing the period, and a views chart (views are stored only as a total).
