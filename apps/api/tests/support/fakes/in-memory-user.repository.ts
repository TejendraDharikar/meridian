import { randomUUID } from "node:crypto";
import { ConflictError, NotFoundError } from "../../../src/errors/app-errors.js";
import type {
  NewUser,
  PendingRegistration,
  UserProfileChanges,
  UserRecord,
  UserRepository,
} from "../../../src/repositories/user.repository.js";

export class InMemoryUserRepository implements UserRepository {
  readonly users = new Map<string, UserRecord>();

  findById(userId: string): Promise<UserRecord | null> {
    return Promise.resolve(this.users.get(userId) ?? null);
  }

  findByEmail(email: string): Promise<UserRecord | null> {
    const match = [...this.users.values()].find((user) => user.email === email);
    return Promise.resolve(match ?? null);
  }

  create(user: NewUser): Promise<UserRecord> {
    if ([...this.users.values()].some((existing) => existing.email === user.email)) {
      return Promise.reject(new ConflictError("duplicate email"));
    }
    const record: UserRecord = {
      id: randomUUID(),
      passwordHash: null,
      timeZone: "Asia/Kathmandu",
      currency: "NPR",
      emailVerifiedAt: null,
      createdAt: new Date(),
      ...user,
    };
    this.users.set(record.id, record);
    return Promise.resolve(record);
  }

  updateProfile(userId: string, changes: UserProfileChanges): Promise<UserRecord> {
    const user = this.users.get(userId);
    if (!user) return Promise.reject(new NotFoundError("User not found"));
    const updated = { ...user, ...changes };
    this.users.set(userId, updated);
    return Promise.resolve(updated);
  }

  replacePendingRegistration(userId: string, registration: PendingRegistration): Promise<void> {
    const user = this.users.get(userId);
    if (user && !user.passwordHash) this.users.set(userId, { ...user, ...registration });
    return Promise.resolve();
  }

  markEmailVerified(userId: string, at: Date): Promise<UserRecord> {
    const user = this.users.get(userId);
    if (!user) return Promise.reject(new NotFoundError("User not found"));
    const updated = { ...user, emailVerifiedAt: user.emailVerifiedAt ?? at };
    this.users.set(userId, updated);
    return Promise.resolve(updated);
  }

  updatePasswordHash(userId: string, passwordHash: string): Promise<void> {
    const user = this.users.get(userId);
    if (user) this.users.set(userId, { ...user, passwordHash });
    return Promise.resolve();
  }

  updateEmail(userId: string, email: string): Promise<UserRecord> {
    const user = this.users.get(userId);
    if (!user) return Promise.reject(new NotFoundError("User not found"));
    if ([...this.users.values()].some((other) => other.id !== userId && other.email === email)) {
      return Promise.reject(new ConflictError("duplicate email"));
    }
    const updated = { ...user, email };
    this.users.set(userId, updated);
    return Promise.resolve(updated);
  }

  delete(userId: string): Promise<void> {
    this.users.delete(userId);
    return Promise.resolve();
  }
}
