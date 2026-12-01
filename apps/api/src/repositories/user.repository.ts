import type { PrismaClient } from "../db/prisma-client.js";
import { isRecordNotFound, isUniqueConstraintViolation } from "../db/prisma-errors.js";
import { ConflictError, NotFoundError } from "../errors/app-errors.js";

export interface UserRecord {
  id: string;
  email: string;
  /** Null until sign-up is finished. */
  passwordHash: string | null;
  displayName: string;
  timeZone: string;
  currency: string;
  emailVerifiedAt: Date | null;
  createdAt: Date;
}

/** A sign-up that has not chosen a password yet. */
export interface NewUser {
  email: string;
  displayName: string;
  timeZone?: string;
  currency?: string;
}

export interface UserProfileChanges {
  displayName?: string;
  timeZone?: string;
  currency?: string;
}

/** Details a person can change by starting sign-up again before choosing a password. */
export interface PendingRegistration {
  displayName: string;
  timeZone?: string;
  currency?: string;
}

export interface UserRepository {
  findById(userId: string): Promise<UserRecord | null>;
  /** Login looks users up by email before their ID is known. */
  findByEmail(email: string): Promise<UserRecord | null>;
  /** Throws ConflictError when the email is already registered. */
  create(user: NewUser): Promise<UserRecord>;
  /** Throws NotFoundError when the user no longer exists. */
  updateProfile(userId: string, changes: UserProfileChanges): Promise<UserRecord>;
  /** Overwrites an unfinished sign-up. Does nothing to an account that has a password. */
  replacePendingRegistration(userId: string, registration: PendingRegistration): Promise<void>;
  /** Records proof of email ownership, keeping the first verification time. */
  markEmailVerified(userId: string, at: Date): Promise<UserRecord>;
  updatePasswordHash(userId: string, passwordHash: string): Promise<void>;
  /** Throws ConflictError when another account already uses the email. */
  updateEmail(userId: string, email: string): Promise<UserRecord>;
  /** Deletes the user and, through cascading foreign keys, every row they own. */
  delete(userId: string): Promise<void>;
}

const USER_FIELDS = {
  id: true,
  email: true,
  passwordHash: true,
  displayName: true,
  timeZone: true,
  currency: true,
  emailVerifiedAt: true,
  createdAt: true,
} as const;

export class PrismaUserRepository implements UserRepository {
  constructor(private readonly prisma: PrismaClient) {}

  findById(userId: string): Promise<UserRecord | null> {
    return this.prisma.user.findUnique({ where: { id: userId }, select: USER_FIELDS });
  }

  findByEmail(email: string): Promise<UserRecord | null> {
    return this.prisma.user.findUnique({ where: { email }, select: USER_FIELDS });
  }

  async create(user: NewUser): Promise<UserRecord> {
    try {
      return await this.prisma.user.create({ data: user, select: USER_FIELDS });
    } catch (error) {
      // A concurrent registration can win the race after the service's own email check.
      if (isUniqueConstraintViolation(error)) {
        throw new ConflictError("An account with this email already exists", { cause: error });
      }
      throw error;
    }
  }

  async updateProfile(userId: string, changes: UserProfileChanges): Promise<UserRecord> {
    try {
      return await this.prisma.user.update({
        where: { id: userId },
        data: changes,
        select: USER_FIELDS,
      });
    } catch (error) {
      if (isRecordNotFound(error)) throw new NotFoundError("User not found", { cause: error });
      throw error;
    }
  }

  async replacePendingRegistration(
    userId: string,
    registration: PendingRegistration,
  ): Promise<void> {
    await this.prisma.user.updateMany({
      where: { id: userId, passwordHash: null },
      data: registration,
    });
  }

  async markEmailVerified(userId: string, at: Date): Promise<UserRecord> {
    await this.prisma.user.updateMany({
      where: { id: userId, emailVerifiedAt: null },
      data: { emailVerifiedAt: at },
    });
    const user = await this.findById(userId);
    if (!user) throw new NotFoundError("User not found");
    return user;
  }

  async updatePasswordHash(userId: string, passwordHash: string): Promise<void> {
    await this.prisma.user.updateMany({ where: { id: userId }, data: { passwordHash } });
  }

  async updateEmail(userId: string, email: string): Promise<UserRecord> {
    try {
      return await this.prisma.user.update({
        where: { id: userId },
        data: { email },
        select: USER_FIELDS,
      });
    } catch (error) {
      // Another account can claim the address between the service's check and this write.
      if (isUniqueConstraintViolation(error)) {
        throw new ConflictError("An account with this email already exists", { cause: error });
      }
      if (isRecordNotFound(error)) throw new NotFoundError("User not found", { cause: error });
      throw error;
    }
  }

  async delete(userId: string): Promise<void> {
    await this.prisma.user.deleteMany({ where: { id: userId } });
  }
}
