"use client";

import { AreaHero, HERO_DEPTH_CLASSES } from "@/components/ui/area-hero";
import { LinesSkeleton } from "@/components/ui/skeleton";
import type { CalendarMonth } from "@/lib/calendar-date";
import { LoadError } from "@/components/ui/load-error";
import { formatMoney } from "@/lib/money";
import { useMonthlySummary } from "../api/use-money";
import { savingsRatePercent } from "../trend-summary";
import type { CurrencyTotals } from "../types";
import { BudgetAlert } from "./budget-alert";
import { CountingMoneyAmount } from "./money-amount";
import { MonthNavigator } from "./month-navigator";

interface MonthHeroProps {
  month: CalendarMonth;
  currentMonth: CalendarMonth;
  currency: string;
  onNavigate: (month: CalendarMonth) => void;
  /** False in the Trends view, whose tiles and chart already cover the month's totals. */
  showTotals?: boolean;
}

// Smaller on phones so "NPR 94,000.00" fits half the card, and a very large amount can wrap.
const SIDE_AMOUNT_CLASSES =
  "font-display text-lg leading-tight font-bold wrap-anywhere sm:text-2xl";

// The narrowest phones have no room for two amounts side by side: each gets a row, name first.
const SIDE_TILE_CLASSES =
  "max-[23.75rem]:col-span-2 max-[23.75rem]:flex max-[23.75rem]:items-baseline max-[23.75rem]:justify-between max-[23.75rem]:gap-2";

const TILE_CLASSES = `depth-3d min-w-0 rounded-2xl bg-white/10 px-3 py-3 sm:px-4 ${HERO_DEPTH_CLASSES}`;

function emptyTotals(currency: string): CurrencyTotals {
  return { currency, incomeMinor: 0, expenseMinor: 0, netMinor: 0 };
}

function OtherCurrencies({ totals }: Readonly<{ totals: CurrencyTotals[] }>) {
  if (totals.length === 0) return null;
  return (
    <div className="relative border-t border-white/15 pt-4 text-sm text-white/85">
      <p className="font-semibold text-white">Other currencies this month</p>
      <ul className="mt-1 flex flex-col gap-1">
        {totals.map((total) => (
          <li key={total.currency}>
            {total.currency}: income {formatMoney(total.incomeMinor, total.currency)}, spent{" "}
            {formatMoney(total.expenseMinor, total.currency)}, net{" "}
            {formatMoney(total.netMinor, total.currency)}
          </li>
        ))}
      </ul>
    </div>
  );
}

function MonthTotals({
  month,
  currency,
  isRunning,
}: Readonly<{ month: CalendarMonth; currency: string; isRunning: boolean }>) {
  const summary = useMonthlySummary(month);

  if (summary.isPending) {
    return <LinesSkeleton label="Loading totals…" tone="hero" />;
  }
  if (summary.isError) {
    return (
      <LoadError tone="hero" onRetry={() => void summary.refetch()}>
        We could not load this month&apos;s totals.
      </LoadError>
    );
  }

  const main =
    summary.data.totals.find((total) => total.currency === currency) ?? emptyTotals(currency);
  const savedPercent = savingsRatePercent(main);
  const others = summary.data.totals.filter((total) => total.currency !== currency);
  return (
    <>
      {/* Phones: Income and Spent side by side, Net across the width under them. sm+: three columns. */}
      <dl className="relative grid grid-cols-2 gap-2 transform-3d sm:grid-cols-3 sm:gap-3">
        <div className={`${SIDE_TILE_CLASSES} ${TILE_CLASSES}`}>
          <dt className="text-sm text-white/85">Income</dt>
          <dd>
            <CountingMoneyAmount
              amountMinor={main.incomeMinor}
              currency={currency}
              className={SIDE_AMOUNT_CLASSES}
            />
          </dd>
        </div>
        <div className={`${SIDE_TILE_CLASSES} ${TILE_CLASSES}`}>
          <dt className="text-sm text-white/85">Spent</dt>
          <dd>
            <CountingMoneyAmount
              amountMinor={main.expenseMinor}
              currency={currency}
              className={SIDE_AMOUNT_CLASSES}
            />
          </dd>
        </div>
        <div className={`col-span-2 sm:col-span-1 ${TILE_CLASSES}`}>
          <dt className="text-sm text-white/85">Net</dt>
          <dd>
            <CountingMoneyAmount
              amountMinor={main.netMinor}
              currency={currency}
              className={`font-display text-2xl font-bold ${main.netMinor < 0 ? "text-highlight" : ""}`}
            />
            {savedPercent !== null && savedPercent >= 0 ? (
              <span className="block text-sm text-white/85">
                {savedPercent}% of income saved{isRunning ? " so far" : ""}
              </span>
            ) : null}
          </dd>
        </div>
      </dl>
      <OtherCurrencies totals={others} />
      <BudgetAlert month={month} />
    </>
  );
}

/** The dark card at the top of Money: which month it is and what came in and went out. */
export function MonthHero({
  month,
  currentMonth,
  currency,
  onNavigate,
  showTotals = true,
}: MonthHeroProps) {
  return (
    <AreaHero label={showTotals ? "Month totals" : "Month"} className="gap-5 sm:gap-6">
      <div className={`depth-3d relative ${HERO_DEPTH_CLASSES}`}>
        <MonthNavigator month={month} currentMonth={currentMonth} onNavigate={onNavigate} />
      </div>
      {showTotals ? (
        <MonthTotals month={month} currency={currency} isRunning={month === currentMonth} />
      ) : null}
    </AreaHero>
  );
}
