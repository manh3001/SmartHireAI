const DAY_MS = 24 * 60 * 60 * 1000;
// Vietnam is UTC+7 all year, so a fixed offset is enough.
const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

export const TREND_WEEKS = 12;

export type WeekCount = {
  /** First and last day of the week, as dd/MM in Vietnam time. */
  from: string;
  to: string;
  count: number;
  isCurrent: boolean;
};

export type WeeklyApplications = {
  weeks: WeekCount[];
  total: number;
  last7Days: number;
  previous7Days: number;
};

/** Number of whole days since 1970-01-01 in Vietnam time. */
function vnDay(date: Date): number {
  return Math.floor((date.getTime() + VN_OFFSET_MS) / DAY_MS);
}

/** Day number of the Monday that starts the week; 1970-01-01 was a Thursday. */
function mondayOf(day: number): number {
  return day - ((day + 3) % 7);
}

function formatDay(day: number): string {
  const [, month, date] = new Date(day * DAY_MS).toISOString().slice(0, 10).split("-");
  return `${date}/${month}`;
}

/** The moment the oldest week shown in the chart begins. */
export function trendStart(now: Date): Date {
  const firstMonday = mondayOf(vnDay(now)) - 7 * (TREND_WEEKS - 1);
  return new Date(firstMonday * DAY_MS - VN_OFFSET_MS);
}

export function computeWeeklyApplications(dates: Date[], now: Date): WeeklyApplications {
  const firstMonday = mondayOf(vnDay(now)) - 7 * (TREND_WEEKS - 1);
  const counts = new Array<number>(TREND_WEEKS).fill(0);
  let last7Days = 0;
  let previous7Days = 0;

  for (const date of dates) {
    const week = Math.floor((vnDay(date) - firstMonday) / 7);
    if (week >= 0 && week < TREND_WEEKS) counts[week]++;

    const age = now.getTime() - date.getTime();
    if (age < 0) continue;
    if (age < 7 * DAY_MS) last7Days++;
    else if (age < 14 * DAY_MS) previous7Days++;
  }

  return {
    weeks: counts.map((count, i) => ({
      from: formatDay(firstMonday + 7 * i),
      to: formatDay(firstMonday + 7 * i + 6),
      count,
      isCurrent: i === TREND_WEEKS - 1,
    })),
    total: counts.reduce((sum, c) => sum + c, 0),
    last7Days,
    previous7Days,
  };
}

/** Smallest round, even axis maximum that fits the value, so the middle tick is a whole number. */
export function axisMax(value: number): number {
  for (let scale = 1; ; scale *= 10) {
    for (const step of [2, 4, 6, 8, 10]) {
      if (step * scale >= value) return step * scale;
    }
  }
}
