import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import ProfileSalaryInsightCard from "../ProfileSalaryInsight";
import type { ProfileSalaryInsight } from "@/lib/salary/profile-insight";

const M = 1_000_000;
const insight: ProfileSalaryInsight = {
  categoryLabel: "Công nghệ thông tin",
  overallMedianMin: 10 * M,
  overallMedianMax: 20 * M,
  overallSample: 3,
  levelLabel: "Middle",
  levelMedianMin: 15 * M,
  levelMedianMax: 25 * M,
  levelSample: 2,
};

describe("ProfileSalaryInsightCard", () => {
  it("renders nothing without an insight", () => {
    expect(renderToStaticMarkup(<ProfileSalaryInsightCard insight={null} />)).toBe("");
  });
  it("renders the category and level medians", () => {
    const html = renderToStaticMarkup(<ProfileSalaryInsightCard insight={insight} />);
    expect(html).toContain("Công nghệ thông tin");
    expect(html).toContain("10 – 20 triệu");
    expect(html).toContain("Ở cấp Middle: 15 – 25 triệu (2 tin)");
    expect(html).toContain('href="/salaries"');
  });
  it("hides the level line when there is no level data", () => {
    const html = renderToStaticMarkup(
      <ProfileSalaryInsightCard insight={{ ...insight, levelLabel: null, levelSample: 0 }} />,
    );
    expect(html).not.toContain("Ở cấp");
  });
});
