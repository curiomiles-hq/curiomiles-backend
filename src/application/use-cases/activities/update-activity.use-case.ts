import { NotFoundError } from '../../errors/application.error.js';
import type { ActivityDTO } from '../../dtos/activity.dto.js';
import { toActivityDTO } from '../../mappers/activity.mapper.js';
import { resolveActivityOptions } from '../../services/supply-option-validator.js';
import { Activity, type ActivityInput } from '../../../domain/entities/activity.entity.js';
import type { ActivityRepository } from '../../../domain/repositories/activity.repository.js';
import type { SupplyOptionRepository } from '../../../domain/repositories/supply-option.repository.js';

export class UpdateActivityUseCase {
  constructor(
    private readonly activities: ActivityRepository,
    private readonly options: SupplyOptionRepository,
  ) {}

  async execute(id: string, input: ActivityInput): Promise<ActivityDTO> {
    const existing = await this.activities.findById(id);
    if (!existing) {
      throw new NotFoundError('Activity not found.', 'ACTIVITY_NOT_FOUND');
    }

    const updated = Activity.update(existing.toProps(), input);
    const optionsById = await resolveActivityOptions(this.options, updated.toProps());
    const saved = await this.activities.save(updated);
    return toActivityDTO(saved, optionsById);
  }
}
