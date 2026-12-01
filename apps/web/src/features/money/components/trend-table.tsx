import { formatMonth } from "@/lib/calendar-date";
import { formatMoney } from "@/lib/money";
import type { MoneyTrend } from "../types";

const CELL_CLASSES = "px-3 py-2 text-right tabular-nums whitespace-nowrap";

/** Every month's figures as a table, behind a toggle, so nothing lives only in the chart. */
export function TrendTable({ trend }: Readonly<{ trend: MoneyTrend }>) {
  const format = (amount: number) => formatMoney(amount, trend.currency);
  return (
    <details className="group">
      <summary className="min-h-11 cursor-pointer content-center self-start text-sm font-semibold text-accent underline underline-offset-4 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent">
        Show as a table
      </summary>
      <div className="mt-2 overflow-x-auto rounded-2xl bg-background">
        <table className="w-full text-sm">
          <caption className="sr-only">Income, spending and net by month</caption>
          <thead>
            <tr className="text-ink/75">
              <th scope="col" className="px-3 py-2 text-left font-semibold">
                Month
              </th>
              <th scope="col" className={`${CELL_CLASSES} font-semibold`}>
                Income
              </th>
              <th scope="col" className={`${CELL_CLASSES} font-semibold`}>
                Spent
              </th>
              <th scope="col" className={`${CELL_CLASSES} font-semibold`}>
                Net
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink/10">
            {trend.months.map((month) => (
              <tr key={month.month}>
                <th scope="row" className="px-3 py-2 text-left font-semibold whitespace-nowrap">
                  {formatMonth(month.month)}
                </th>
                <td className={CELL_CLASSES}>{format(month.incomeMinor)}</td>
                <td className={CELL_CLASSES}>{format(month.expenseMinor)}</td>
                <td className={CELL_CLASSES}>{format(month.netMinor)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t border-ink/20 font-semibold">
              <th scope="row" className="px-3 py-2 text-left">
                Total
              </th>
              <td className={CELL_CLASSES}>{format(trend.totals.incomeMinor)}</td>
              <td className={CELL_CLASSES}>{format(trend.totals.expenseMinor)}</td>
              <td className={CELL_CLASSES}>{format(trend.totals.netMinor)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </details>
  );
}
