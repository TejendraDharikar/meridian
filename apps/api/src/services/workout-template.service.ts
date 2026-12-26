import { NotFoundError } from "../errors/app-errors.js";
import type { ExerciseRepository } from "../repositories/exercise.repository.js";
import type {
  NewWorkoutTemplate,
  WorkoutTemplateRecord,
  WorkoutTemplateRepository,
} from "../repositories/workout-template.repository.js";
import { requireNonBlank } from "./text-rules.js";
import { assertKnownExercisesOnce, assertTargetsMatchKinds } from "./workout-rules.js";

const NAME_PATH = "/body/name";
const NAME_LABEL = "Name";

function templateNotFound(): NotFoundError {
  return new NotFoundError("Workout template not found");
}

export class WorkoutTemplateService {
  constructor(
    private readonly templates: WorkoutTemplateRepository,
    private readonly exercises: ExerciseRepository,
  ) {}

  list(userId: string): Promise<WorkoutTemplateRecord[]> {
    return this.templates.list(userId);
  }

  async create(userId: string, input: NewWorkoutTemplate): Promise<WorkoutTemplateRecord> {
    return this.templates.create(userId, await this.toValidTemplate(userId, input));
  }

  async replace(
    userId: string,
    id: string,
    input: NewWorkoutTemplate,
  ): Promise<WorkoutTemplateRecord> {
    const template = await this.toValidTemplate(userId, input);
    const replaced = await this.templates.replace(userId, id, template);
    if (!replaced) throw templateNotFound();
    return replaced;
  }

  async delete(userId: string, id: string): Promise<void> {
    if (!(await this.templates.delete(userId, id))) throw templateNotFound();
  }

  private async toValidTemplate(
    userId: string,
    input: NewWorkoutTemplate,
  ): Promise<NewWorkoutTemplate> {
    const name = requireNonBlank(input.name, NAME_PATH, NAME_LABEL);
    const exercises = await this.exercises.list(userId);
    assertKnownExercisesOnce(input.exercises, exercises);
    assertTargetsMatchKinds(input.exercises, exercises);
    return { name, exercises: input.exercises };
  }
}
