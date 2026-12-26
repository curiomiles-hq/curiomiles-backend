import { CreateActivityUseCase } from '../application/use-cases/activities/create-activity.use-case.js';
import { ListActivitiesUseCase } from '../application/use-cases/activities/list-activities.use-case.js';
import { UpdateActivityUseCase } from '../application/use-cases/activities/update-activity.use-case.js';
import { CreateAmenityUseCase } from '../application/use-cases/stays/create-amenity.use-case.js';
import { CreateStayUseCase } from '../application/use-cases/stays/create-stay.use-case.js';
import { ListStayOptionsUseCase } from '../application/use-cases/stays/list-stay-options.use-case.js';
import { ListStaysUseCase } from '../application/use-cases/stays/list-stays.use-case.js';
import { UpdateStayUseCase } from '../application/use-cases/stays/update-stay.use-case.js';
import { CreateTransportUseCase } from '../application/use-cases/transports/create-transport.use-case.js';
import { ListTransportsUseCase } from '../application/use-cases/transports/list-transports.use-case.js';
import { UpdateTransportUseCase } from '../application/use-cases/transports/update-transport.use-case.js';
import { MongooseActivityRepository } from '../infrastructure/database/mongoose/repositories/mongoose-activity.repository.js';
import { MongooseStayOptionRepository } from '../infrastructure/database/mongoose/repositories/mongoose-stay-option.repository.js';
import { MongooseStayRepository } from '../infrastructure/database/mongoose/repositories/mongoose-stay.repository.js';
import { MongooseTransportRepository } from '../infrastructure/database/mongoose/repositories/mongoose-transport.repository.js';
import { CryptoIdGenerator } from '../infrastructure/id/crypto-id-generator.js';
import { ActivityController } from '../presentation/http/controllers/activity.controller.js';
import { StayController } from '../presentation/http/controllers/stay.controller.js';
import { TransportController } from '../presentation/http/controllers/transport.controller.js';

export interface Container {
  activityController: ActivityController;
  stayController: StayController;
  transportController: TransportController;
}

export function buildContainer(): Container {
  const activityRepository = new MongooseActivityRepository();
  const stayRepository = new MongooseStayRepository();
  const stayOptionRepository = new MongooseStayOptionRepository();
  const transportRepository = new MongooseTransportRepository();
  const idGenerator = new CryptoIdGenerator();

  return {
    activityController: new ActivityController(
      new ListActivitiesUseCase(activityRepository),
      new CreateActivityUseCase(activityRepository, idGenerator),
      new UpdateActivityUseCase(activityRepository),
    ),
    stayController: new StayController(
      new ListStaysUseCase(stayRepository, stayOptionRepository),
      new CreateStayUseCase(stayRepository, stayOptionRepository, idGenerator),
      new UpdateStayUseCase(stayRepository, stayOptionRepository),
      new ListStayOptionsUseCase(stayOptionRepository),
      new CreateAmenityUseCase(stayOptionRepository, idGenerator),
    ),
    transportController: new TransportController(
      new ListTransportsUseCase(transportRepository),
      new CreateTransportUseCase(transportRepository, idGenerator),
      new UpdateTransportUseCase(transportRepository),
    ),
  };
}
