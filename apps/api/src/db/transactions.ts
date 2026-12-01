import { Prisma } from "../generated/prisma/client.js";

/**
 * For transactions that update a user's rows by a range and then insert a row, such as storing a
 * verification code (it retires the user's older codes first).
 *
 * READ COMMITTED locks only the rows actually changed, so simultaneous sign-ups of different users
 * never block each other. It is Postgres's default; it is stated here because the code once ran on
 * MySQL, whose stricter default locked index gaps and deadlocked those sign-ups (ADR 0005), and so
 * the guarantee does not depend on a server setting.
 */
export const ROW_LOCKING_TRANSACTION = {
  isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
} as const;
