import { DependencyUnavailableError } from "../errors/app-errors.js";
import type { HealthRepository } from "../repositories/health.repository.js";

export class HealthService {
  constructor(private readonly healthRepository: HealthRepository) {}

  /** Throws DependencyUnavailableError when the database cannot answer a trivial query. */
  async assertReady(): Promise<void> {
    try {
      await this.healthRepository.pingDatabase();
    } catch (error) {
      throw new DependencyUnavailableError("Database is not reachable", { cause: error });
    }
  }
}
