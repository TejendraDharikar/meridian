import type {
  BodyProfileRecord,
  BodyProfileRepository,
} from "../../../src/repositories/body-profile.repository.js";

export class InMemoryBodyProfileRepository implements BodyProfileRepository {
  private readonly profiles = new Map<string, BodyProfileRecord>();

  find(userId: string): Promise<BodyProfileRecord | null> {
    return Promise.resolve(this.profiles.get(userId) ?? null);
  }

  save(userId: string, profile: BodyProfileRecord): Promise<void> {
    this.profiles.set(userId, profile);
    return Promise.resolve();
  }
}
