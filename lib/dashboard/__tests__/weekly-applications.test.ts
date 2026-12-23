import { describe, it, expect } from "vitest";
import { axisMax, computeWeeklyApplications, trendStart } from "../weekly-applications";

// Wednesday 23/12/2026, 10:00 in Vietnam. The week began on Monday 21/12.
const now = new Date("2026-12-23T10:00:00+07:00");
const at = (iso: string) => new Date(iso);

describe("computeWeeklyApplications", () => {
  it("returns 12 weeks ending with the current one, with zeros for empty weeks", () => {
    const { weeks, total } = computeWeeklyApplications([], now);
    expect(weeks).toHaveLength(12);
    expect(weeks[0]).toEqual({ from: "05/10", to: "11/10", count: 0, isCurrent: false });
    expect(weeks[11]).toEqual({ from: "21/12", to: "27/12", count: 0, isCurrent: true });
    expect(total).toBe(0);
  });

  it("splits weeks at Monday midnight in Vietnam time", () => {
    const { weeks } = computeWeeklyApplications(
      [
        at("2026-12-20T23:59:59+07:00"),
        at("2026-12-21T00:00:00+07:00"),
        // Still Sunday in UTC, already Monday in Vietnam.
        at("2026-12-20T20:00:00Z"),
      ],
      now,
    );
    expect(weeks[10].count).toBe(1);
    expect(weeks[11].count).toBe(2);
  });

  it("treats Sunday as the last day of the week", () => {
    const { weeks } = computeWeeklyApplications([], at("2026-12-27T23:00:00+07:00"));
    expect(weeks[11].from).toBe("21/12");
  });

  it("ignores applications older than the first week", () => {
    const start = trendStart(now);
    expect(start).toEqual(at("2026-10-05T00:00:00+07:00"));
    const { weeks, total } = computeWeeklyApplications([start, new Date(start.getTime() - 1)], now);
    expect(weeks[0].count).toBe(1);
    expect(total).toBe(1);
  });

  it("compares the last 7 days with the 7 days before", () => {
    const result = computeWeeklyApplications(
      [
        at("2026-12-23T09:00:00+07:00"),
        at("2026-12-16T10:00:01+07:00"),
        at("2026-12-16T10:00:00+07:00"),
        at("2026-12-09T10:00:00+07:00"),
      ],
      now,
    );
    expect(result.last7Days).toBe(2);
    expect(result.previous7Days).toBe(1);
  });
});

describe("axisMax", () => {
  it.each([[0, 2], [1, 2], [3, 4], [10, 10], [11, 20], [45, 60], [101, 200]])("%i -> %i", (value, expected) => {
    expect(axisMax(value)).toBe(expected);
  });
});
