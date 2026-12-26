import { CreateAmenityUseCase } from '../application/use-cases/stays/create-amenity.use-case.js';
import { CreateStayUseCase } from '../application/use-cases/stays/create-stay.use-case.js';
import { ListStayOptionsUseCase } from '../application/use-cases/stays/list-stay-options.use-case.js';
import { ListStaysUseCase } from '../application/use-cases/stays/list-stays.use-case.js';
import { UpdateStayUseCase } from '../application/use-cases/stays/update-stay.use-case.js';
import { MongooseStayOptionRepository } from '../infrastructure/database/mongoose/repositories/mongoose-stay-option.repository.js';
import { MongooseStayRepository } from '../infrastructure/database/mongoose/repositories/mongoose-stay.repository.js';
import { CryptoIdGenerator } from '../infrastructure/id/crypto-id-generator.js';
import { StayController } from '../presentation/http/controllers/stay.controller.js';

export interface Container {
  stayController: StayController;
}

export function buildContainer(): Container {
  const stayRepository = new MongooseStayRepository();
  const stayOptionRepository = new MongooseStayOptionRepository();
  const idGenerator = new CryptoIdGenerator();

  return {
    stayController: new StayController(
      new ListStaysUseCase(stayRepository, stayOptionRepository),
      new CreateStayUseCase(stayRepository, stayOptionRepository, idGenerator),
      new UpdateStayUseCase(stayRepository, stayOptionRepository),
      new ListStayOptionsUseCase(stayOptionRepository),
      new CreateAmenityUseCase(stayOptionRepository, idGenerator),
    ),
  };
}
