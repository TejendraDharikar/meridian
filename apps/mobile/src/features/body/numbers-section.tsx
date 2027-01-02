import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Card } from "@/components/card";
import { Heading } from "@/components/heading";
import { Notice } from "@/components/notice";
import { TextButton } from "@/components/text-button";
import { SPACING, useColors } from "@/lib/theme";
import { BmiScale } from "./bmi-scale";
import type { BodyNumbers } from "./body-numbers";
import { AIM_LABELS, BMI_LABELS, WAIST_LABELS } from "./labels";

const oneDecimal = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 1 });
const whole = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 0 });

const CHILD_NOTE =
  "These formulas are only for adults of 18 and over, because growing changes them. You can " +
  "still follow your weight and measurements here.";
const GOAL_TOO_LOW =
  "Your goal weight is below the healthy range for your height, so the food suggestion keeps " +
  "your weight instead. Talk to a doctor before aiming that low.";
const METHODS = [
  "BMI is weight divided by height twice, in World Health Organization classes. It cannot tell " +
    "muscle from fat. For people of South Asian background, health risks can start from a BMI of " +
    "about 23.",
  "A waist under half your height is healthy. It says more about belly fat than BMI does.",
  "Calories at rest use the Mifflin-St Jeor equation, and your activity level multiplies them by " +
    "1.2 to 1.9. For most people the real number is within about 10%.",
  "To lose weight the suggestion is 15% less than a normal day, and to gain 10% more. Protein is " +
    "1.2 to 1.6 g per kg, counted on no more than the heaviest healthy weight.",
];

/** "weight, height and sex". By hand, because Android's engine may lack Intl.ListFormat. */
function joinWords(words: readonly string[]): string {
  const last = words.at(-1) ?? "";
  return words.length < 2 ? last : `${words.slice(0, -1).join(", ")} and ${last}`;
}

function Fact({ label, value, note }: Readonly<{ label: string; value: string; note: string }>) {
  const colors = useColors();
  return (
    <View accessible accessibilityLabel={`${label}: ${value}. ${note}`} style={styles.fact}>
      <Text style={{ color: colors.inkMuted }}>{label}</Text>
      <Text style={[styles.value, { color: colors.ink }]}>{value}</Text>
      <Text style={{ color: colors.inkMuted }}>{note}</Text>
    </View>
  );
}

function Facts({ numbers }: Readonly<{ numbers: BodyNumbers }>) {
  const { bmi, healthyWeightKg, calories, proteinGrams, waist } = numbers;
  const calorieText = (amount: number) => `${whole.format(amount)} kcal`;
  return (
    <>
      {bmi ? (
        <View>
          <Fact
            label="Body mass index (BMI)"
            value={oneDecimal.format(bmi.value)}
            note={BMI_LABELS[bmi.class]}
          />
          <BmiScale bmi={bmi.value} />
        </View>
      ) : null}
      {healthyWeightKg ? (
        <Fact
          label="Healthy weight for your height"
          value={`${whole.format(healthyWeightKg.min)}–${whole.format(healthyWeightKg.max)} kg`}
          note="A BMI from 18.5 to 24.9"
        />
      ) : null}
      {waist ? (
        <Fact
          label="Waist compared with height"
          value={waist.ratio.toFixed(2)}
          note={WAIST_LABELS[waist.class]}
        />
      ) : null}
      {calories ? (
        <>
          <Fact
            label="Burned at rest"
            value={calorieText(calories.resting)}
            note="A whole day of doing nothing"
          />
          <Fact
            label="Burned on a normal day"
            value={calorieText(calories.daily)}
            note="Rest plus your activity"
          />
          <Fact
            label="Suggested food a day"
            value={calorieText(calories.suggested)}
            note={AIM_LABELS[calories.aim]}
          />
        </>
      ) : null}
      {proteinGrams ? (
        <Fact
          label="Suggested protein a day"
          value={`${String(proteinGrams.min)}–${String(proteinGrams.max)} g`}
          note="For someone who trains"
        />
      ) : null}
    </>
  );
}

function HowItWorks() {
  const colors = useColors();
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <Text style={{ color: colors.inkMuted }}>
        Estimates for healthy adults, not medical advice. They do not hold during pregnancy. Ask a
        doctor about your health.
      </Text>
      <View style={styles.toggle}>
        <TextButton
          label={isOpen ? "Hide how these are worked out" : "How these are worked out"}
          onPress={() => {
            setIsOpen(!isOpen);
          }}
        />
      </View>
      {isOpen
        ? METHODS.map((method) => (
            <Text key={method} style={{ color: colors.inkMuted }}>
              {method}
            </Text>
          ))
        : null}
    </>
  );
}

/** What the weight and details say, each only when there is enough to work it out. */
export function NumbersSection({ numbers }: Readonly<{ numbers: BodyNumbers }>) {
  const colors = useColors();
  const { missing, isChild } = numbers;
  const hasNumbers = numbers.healthyWeightKg !== null;
  return (
    <Card>
      <Heading>Your numbers</Heading>
      {isChild ? <Text style={{ color: colors.ink }}>{CHILD_NOTE}</Text> : null}
      {hasNumbers ? <Facts numbers={numbers} /> : null}
      {numbers.isGoalTooLow ? <Notice message={GOAL_TOO_LOW} tone="warning" /> : null}
      {!isChild && missing.length > 0 ? (
        <Text style={{ color: colors.ink }}>
          Add your {joinWords(missing)} to see {hasNumbers ? "the rest" : "your numbers"}.
        </Text>
      ) : null}
      {hasNumbers ? <HowItWorks /> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  fact: { paddingVertical: SPACING.xs },
  value: { fontSize: 22, fontWeight: "700" },
  // Lines the button's text up with the text above it.
  toggle: { flexDirection: "row", marginLeft: -SPACING.sm },
});
