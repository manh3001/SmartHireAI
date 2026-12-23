import { axisMax, TREND_WEEKS, type WeeklyApplications } from "@/lib/dashboard/weekly-applications";
import { cn } from "@/lib/utils";

// Few enough date labels to fit a phone.
const LABELLED_WEEKS = [0, 4, 8];

function comparison(last: number, previous: number): string {
  if (last === previous) return "bằng 7 ngày trước đó";
  const difference = Math.abs(last - previous);
  return `${last > previous ? "nhiều" : "ít"} hơn ${difference} so với 7 ngày trước đó`;
}

export default function WeeklyApplicationsChart({ data }: { data: WeeklyApplications }) {
  const { weeks, total, last7Days, previous7Days } = data;
  const peak = Math.max(...weeks.map((w) => w.count));
  const max = axisMax(peak);
  const peakIndex = weeks.findIndex((w) => w.count === peak);

  return (
    <section className="mb-8" aria-labelledby="weekly-applications-title">
      <h2 id="weekly-applications-title" className="mb-3 text-base font-semibold text-foreground">
        Đơn ứng tuyển theo tuần
      </h2>
      <div className="rounded-lg border border-border bg-background p-4">
        {total === 0 ? (
          <p className="text-sm text-muted-foreground">
            Chưa có đơn ứng tuyển nào trong {TREND_WEEKS} tuần qua.
          </p>
        ) : (
          <>
            <p className="text-sm text-muted-foreground">
              <span className="text-xl font-bold text-foreground">{last7Days} đơn</span> trong 7 ngày
              qua, {comparison(last7Days, previous7Days)}
            </p>

            <div className="mt-8 flex gap-2">
              <div
                aria-hidden="true"
                className="flex h-36 flex-col justify-between text-right text-xs leading-none tabular-nums text-muted-foreground"
              >
                <span className="-translate-y-1/2">{max}</span>
                <span>{max / 2}</span>
                <span className="translate-y-1/2">0</span>
              </div>

              <div className="min-w-0 flex-1">
                <div className="relative h-36">
                  <div aria-hidden="true" className="absolute inset-0 flex flex-col justify-between">
                    <div className="h-px bg-border" />
                    <div className="h-px bg-border" />
                    <div className="h-px bg-border" />
                  </div>
                  <ol className="relative flex h-full">
                    {weeks.map((week, i) => (
                      <li key={i} className="h-full flex-1">
                        <button
                          type="button"
                          aria-label={`${week.isCurrent ? "Tuần này, " : "Tuần "}${week.from} đến ${week.to}: ${week.count} đơn`}
                          className="group relative flex h-full w-full cursor-default items-end justify-center rounded-sm px-px outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <span
                            className={cn(
                              "relative block w-full max-w-6 rounded-t group-hover:opacity-80",
                              week.isCurrent ? "bg-primary/50" : "bg-primary",
                            )}
                            style={{ height: `${(week.count / max) * 100}%` }}
                          >
                            {i === peakIndex && (
                              <span className="absolute inset-x-0 bottom-full mb-1 text-center text-xs leading-none font-medium text-foreground">
                                {week.count}
                              </span>
                            )}
                          </span>
                          <span
                            aria-hidden="true"
                            className={cn(
                              "pointer-events-none invisible absolute bottom-full z-10 mb-1 rounded-md bg-popover px-2 py-1 text-xs whitespace-nowrap text-muted-foreground shadow-md ring-1 ring-foreground/10 group-hover:visible group-focus:visible",
                              i < 3 && "left-0",
                              i >= weeks.length - 3 && "right-0",
                            )}
                          >
                            <strong className="text-popover-foreground">{week.count} đơn</strong>{" "}
                            {week.from} – {week.to}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ol>
                </div>
                <div aria-hidden="true" className="mt-2 flex text-xs text-muted-foreground">
                  {weeks.map((week, i) => (
                    <span
                      key={i}
                      className={cn(
                        "flex flex-1 whitespace-nowrap",
                        week.isCurrent ? "justify-end" : i === 0 ? "justify-start" : "justify-center",
                      )}
                    >
                      {/* Zero width lets the text overflow its narrow column. */}
                      {(week.isCurrent || LABELLED_WEEKS.includes(i)) && (
                        <span
                          className={cn(
                            "flex w-0",
                            week.isCurrent ? "justify-end" : i === 0 ? "justify-start" : "justify-center",
                          )}
                        >
                          {week.isCurrent ? "Tuần này" : week.from}
                        </span>
                      )}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <details className="mt-4 text-sm">
              <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
                Xem bảng số liệu
              </summary>
              <table className="mt-2 w-full">
                <thead>
                  <tr className="border-b border-border text-muted-foreground">
                    <th scope="col" className="py-1.5 text-left font-medium">Tuần</th>
                    <th scope="col" className="py-1.5 text-right font-medium">Số đơn</th>
                  </tr>
                </thead>
                <tbody>
                  {weeks.map((week, i) => (
                    <tr key={i} className="border-b border-border last:border-0">
                      <td className="py-1.5 text-foreground">
                        {week.from} – {week.to}
                        {week.isCurrent && " (tuần này)"}
                      </td>
                      <td className="py-1.5 text-right tabular-nums text-foreground">{week.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          </>
        )}
      </div>
    </section>
  );
}
