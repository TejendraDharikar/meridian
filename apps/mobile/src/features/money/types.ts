import type { components } from "@meridian/contract";

type Schemas = components["schemas"];

export type Transaction = Schemas["Transaction"];
export type Category = Schemas["Category"];
export type CurrencyTotals = Schemas["CurrencyTotals"];
export type BudgetProgress = Schemas["BudgetProgress"];
export type BudgetStatus = Schemas["BudgetStatus"];
export type RecurringTransaction = Schemas["RecurringTransaction"];
export type RecurrenceFrequency = Schemas["RecurrenceFrequency"];
export type MonthTotals = Schemas["MonthTotals"];
export type MoneyTrend = Schemas["MoneyTrend"];
export type TrendLength = Schemas["TrendLength"];
