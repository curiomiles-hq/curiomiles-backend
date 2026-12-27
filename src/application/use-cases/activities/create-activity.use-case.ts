import type { ActivityDTO } from '../../dtos/activity.dto.js';
import { toActivityDTO } from '../../mappers/activity.mapper.js';
import { resolveActivityOptions } from '../../services/supply-option-validator.js';
import { Activity, type ActivityInput } from '../../../domain/entities/activity.entity.js';
import type { ActivityRepository } from '../../../domain/repositories/activity.repository.js';
import type { SupplyOptionRepository } from '../../../domain/repositories/supply-option.repository.js';

export class CreateActivityUseCase {
  constructor(
    private readonly activities: ActivityRepository,
    private readonly options: SupplyOptionRepository,
  ) {}

  async execute(input: ActivityInput): Promise<ActivityDTO> {
    const activity = Activity.create(input);
    const optionsById = await resolveActivityOptions(this.options, activity.toProps());
    const saved = await this.activities.save(activity);
    return toActivityDTO(saved, optionsById);
  }
}
