import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import WeeklyApplicationsChart from "../WeeklyApplicationsChart";
import { computeWeeklyApplications } from "@/lib/dashboard/weekly-applications";

const now = new Date("2026-12-23T10:00:00+07:00");
const daysAgo = (n: number) => new Date(now.getTime() - n * 24 * 60 * 60 * 1000);
const renderChart = (dates: Date[]) =>
  renderToStaticMarkup(<WeeklyApplicationsChart data={computeWeeklyApplications(dates, now)} />);

describe("WeeklyApplicationsChart", () => {
  it("shows a message instead of an empty chart", () => {
    const html = renderChart([]);
    expect(html).toContain("Chưa có đơn ứng tuyển nào trong 12 tuần qua.");
    expect(html).not.toContain("<button");
  });

  it("describes every week and lists it in the table", () => {
    const html = renderChart([now, now, daysAgo(10)]);
    expect(html.match(/<button/g)).toHaveLength(12);
    expect(html).toContain('aria-label="Tuần này, 21/12 đến 27/12: 2 đơn"');
    expect(html).toContain('aria-label="Tuần 07/12 đến 13/12: 1 đơn"');
    expect(html).toContain("21/12 – 27/12 (tuần này)");
  });

  it.each([
    [[1, 2, 8], "nhiều hơn 1 so với 7 ngày trước đó"],
    [[8], "ít hơn 1 so với 7 ngày trước đó"],
    [[1, 8], "bằng 7 ngày trước đó"],
  ])("compares applications from %j days ago", (days, text) => {
    expect(renderChart(days.map(daysAgo))).toContain(text);
  });
});
