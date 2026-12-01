"use client";

import { useHasDrawn } from "@/lib/use-has-drawn";
import { useCategories } from "@/features/categories/api/use-categories";
import { formatMoney } from "@/lib/money";
import { shareOfSpendingPercent } from "../trend-summary";
import type { MoneyTrend } from "../types";

const UNCATEGORISED_LABEL = "Uncategorised";
const UNCATEGORISED_COLOR = "#8D99AE";

/** The period's largest spending categories, each with its share of all spending. */
export function TrendTopCategories({ trend }: Readonly<{ trend: MoneyTrend }>) {
  const categories = useCategories("EXPENSE");
  const hasDrawn = useHasDrawn();
  const colorsById = new Map(
    (categories.data?.items ?? []).map((category) => [category.id, category.color]),
  );
  if (trend.topCategories.length === 0) return null;
  return (
    <div className="flex flex-col gap-3">
      <h3 className="font-display text-lg font-bold">Where the money went</h3>
      <ol aria-label="Top spending categories" className="flex flex-col gap-3">
        {trend.topCategories.map((item) => {
          const share = shareOfSpendingPercent(item.amountMinor, trend.totals.expenseMinor);
          return (
            <li key={item.categoryId ?? UNCATEGORISED_LABEL} className="flex flex-col gap-1.5">
              <div className="flex items-baseline justify-between gap-3">
                <span className="font-semibold break-words">
                  {item.categoryName ?? UNCATEGORISED_LABEL}
                </span>
                <span className="text-sm whitespace-nowrap">
                  <span className="font-semibold">
                    {formatMoney(item.amountMinor, trend.currency)}
                  </span>
                  <span className="text-ink/75"> · {share}%</span>
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-ink/10" aria-hidden="true">
                <div
                  className="h-full rounded-full transition-[width] duration-700 ease-out motion-reduce:transition-none"
                  style={{
                    width: `${String(hasDrawn ? share : 0)}%`,
                    backgroundColor: colorsById.get(item.categoryId ?? "") ?? UNCATEGORISED_COLOR,
                  }}
                />
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
