import type { PrismaClient } from "../db/prisma-client.js";
import type { ActivityLevel, Sex } from "../generated/prisma/enums.js";
import { type CalendarDate, fromDateColumn, toDateColumn } from "../lib/calendar-date.js";

export interface BodyProfileRecord {
  heightMillimeters: number | null;
  birthDate: CalendarDate | null;
  sex: Sex | null;
  activityLevel: ActivityLevel | null;
  goalWeightGrams: number | null;
}

export interface BodyProfileRepository {
  /** Null when the user has not filled it in. */
  find(userId: string): Promise<BodyProfileRecord | null>;
  save(userId: string, profile: BodyProfileRecord): Promise<void>;
}

export class PrismaBodyProfileRepository implements BodyProfileRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async find(userId: string): Promise<BodyProfileRecord | null> {
    const row = await this.prisma.bodyProfile.findUnique({
      where: { userId },
      select: {
        heightMillimeters: true,
        birthDate: true,
        sex: true,
        activityLevel: true,
        goalWeightGrams: true,
      },
    });
    return row && { ...row, birthDate: row.birthDate && fromDateColumn(row.birthDate) };
  }

  async save(userId: string, profile: BodyProfileRecord): Promise<void> {
    const data = { ...profile, birthDate: profile.birthDate && toDateColumn(profile.birthDate) };
    await this.prisma.bodyProfile.upsert({
      where: { userId },
      create: { userId, ...data },
      update: data,
    });
  }
}
