import type { components } from "@meridian/contract";

type Schemas = components["schemas"];

export type Transaction = Schemas["Transaction"];
export type TransactionPage = Schemas["TransactionPage"];
export type TransactionType = Schemas["TransactionType"];
export type CurrencyTotals = Schemas["CurrencyTotals"];
export type CategorySpend = Schemas["CategorySpend"];
export type Budget = Schemas["Budget"];
export type BudgetProgress = Schemas["BudgetProgress"];
export type BudgetStatus = Schemas["BudgetStatus"];
export type MonthTotals = Schemas["MonthTotals"];
export type MoneyTrend = Schemas["MoneyTrend"];
export type TrendLength = Schemas["TrendLength"];
export type RecurringTransaction = Schemas["RecurringTransaction"];
export type RecurrenceFrequency = Schemas["RecurrenceFrequency"];
