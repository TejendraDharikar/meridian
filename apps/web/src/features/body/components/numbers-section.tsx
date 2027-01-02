import type { ReactNode } from "react";
import { CountUp } from "@/components/ui/count-up";
import type { BodyNumbers } from "../body-numbers";
import { AIM_LABELS, BMI_LABELS, WAIST_LABELS } from "../labels";
import { BmiScale } from "./bmi-scale";

const oneDecimal = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 1 });
const whole = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 0 });
const listFormat = new Intl.ListFormat("en-GB", { type: "conjunction" });

function formatCalories(calories: number): string {
  return `${whole.format(calories)} kcal`;
}

function Tile({
  label,
  note,
  children,
}: Readonly<{ label: string; note: string; children: ReactNode }>) {
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-2xl bg-background p-3 sm:p-4">
      <dt className="text-sm text-ink/75">{label}</dt>
      <dd className="flex flex-col gap-1">
        <span className="font-display text-xl font-bold tabular-nums sm:text-2xl">{children}</span>
        <span className="text-sm text-ink/75">{note}</span>
      </dd>
    </div>
  );
}

function Tiles({ numbers }: Readonly<{ numbers: BodyNumbers }>) {
  const { bmi, healthyWeightKg, calories, proteinGrams, waist } = numbers;
  return (
    <dl className="grid gap-3 min-[23.75rem]:grid-cols-2">
      {bmi ? (
        <div className="flex flex-col gap-2 rounded-2xl bg-background p-4 min-[23.75rem]:col-span-2">
          <dt className="text-sm text-ink/75">Body mass index (BMI)</dt>
          <dd className="flex flex-col gap-2">
            <span className="flex flex-wrap items-baseline gap-x-3">
              <span className="font-display text-2xl font-bold tabular-nums">
                {oneDecimal.format(bmi.value)}
              </span>
              <span className="text-sm">{BMI_LABELS[bmi.class]}</span>
            </span>
            <BmiScale bmi={bmi.value} />
          </dd>
        </div>
      ) : null}
      {healthyWeightKg ? (
        <Tile label="Healthy weight for your height" note="A BMI from 18.5 to 24.9">
          {whole.format(healthyWeightKg.min)}–{whole.format(healthyWeightKg.max)} kg
        </Tile>
      ) : null}
      {waist ? (
        <Tile label="Waist compared with height" note={WAIST_LABELS[waist.class]}>
          {waist.ratio.toFixed(2)}
        </Tile>
      ) : null}
      {calories ? (
        <>
          <Tile label="Burned at rest" note="A whole day of doing nothing">
            <CountUp value={calories.resting} format={formatCalories} />
          </Tile>
          <Tile label="Burned on a normal day" note="Rest plus your activity">
            <CountUp value={calories.daily} format={formatCalories} />
          </Tile>
          <Tile label="Suggested food a day" note={AIM_LABELS[calories.aim]}>
            <CountUp value={calories.suggested} format={formatCalories} />
          </Tile>
        </>
      ) : null}
      {proteinGrams ? (
        <Tile label="Suggested protein a day" note="For someone who trains">
          {proteinGrams.min}–{proteinGrams.max} g
        </Tile>
      ) : null}
    </dl>
  );
}

function HowItWorks() {
  return (
    <details>
      <summary className="min-h-11 w-fit cursor-pointer content-center text-sm font-semibold text-accent underline underline-offset-4 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent">
        How these are worked out
      </summary>
      <ul className="mt-2 flex list-disc flex-col gap-2 pl-5 text-sm text-ink/75">
        <li>
          BMI is weight divided by height twice, in World Health Organization classes. It cannot
          tell muscle from fat. For people of South Asian background, health risks can start from a
          BMI of about 23.
        </li>
        <li>
          A waist under half your height is healthy. It says more about belly fat than BMI does.
        </li>
        <li>
          Calories at rest use the Mifflin-St Jeor equation, and your activity level multiplies them
          by 1.2 to 1.9. For most people the real number is within about 10%.
        </li>
        <li>
          To lose weight the suggestion is 15% less than a normal day, and to gain 10% more. Protein
          is 1.2 to 1.6 g per kg, counted on no more than the heaviest healthy weight.
        </li>
      </ul>
    </details>
  );
}

/** What the weight and details say, each only when there is enough to work it out. */
export function NumbersSection({ numbers }: Readonly<{ numbers: BodyNumbers }>) {
  const { missing, isChild } = numbers;
  const hasNumbers = numbers.healthyWeightKg !== null;
  return (
    <section
      aria-labelledby="body-numbers-heading"
      className="flex flex-col gap-4 rounded-3xl bg-surface p-5 shadow-sm"
    >
      <h2 id="body-numbers-heading" className="font-display text-xl font-bold">
        Your numbers
      </h2>
      {isChild ? (
        <p>
          These formulas are only for adults of 18 and over, because growing changes them. You can
          still follow your weight and measurements here.
        </p>
      ) : null}
      {hasNumbers ? <Tiles numbers={numbers} /> : null}
      {numbers.isGoalTooLow ? (
        <p className="rounded-2xl bg-warning/12 p-4 text-sm text-warning">
          Your goal weight is below the healthy range for your height, so the food suggestion keeps
          your weight instead. Talk to a doctor before aiming that low.
        </p>
      ) : null}
      {!isChild && missing.length > 0 ? (
        <p className="text-sm">
          Add your {listFormat.format(missing)} to see {hasNumbers ? "the rest" : "your numbers"}.
        </p>
      ) : null}
      {hasNumbers ? (
        <>
          <p className="text-sm text-ink/75">
            Estimates for healthy adults, not medical advice. They do not hold during pregnancy. Ask
            a doctor about your health.
          </p>
          <HowItWorks />
        </>
      ) : null}
    </section>
  );
}
