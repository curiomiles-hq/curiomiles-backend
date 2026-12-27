import { CreateActivityUseCase } from '../application/use-cases/activities/create-activity.use-case.js';
import { ListActivitiesUseCase } from '../application/use-cases/activities/list-activities.use-case.js';
import { UpdateActivityUseCase } from '../application/use-cases/activities/update-activity.use-case.js';
import { CreateAmenityUseCase } from '../application/use-cases/stays/create-amenity.use-case.js';
import { CreateStayUseCase } from '../application/use-cases/stays/create-stay.use-case.js';
import { ListStayOptionsUseCase } from '../application/use-cases/stays/list-stay-options.use-case.js';
import { ListStaysUseCase } from '../application/use-cases/stays/list-stays.use-case.js';
import { UpdateStayUseCase } from '../application/use-cases/stays/update-stay.use-case.js';
import { CreateSupplyOptionUseCase } from '../application/use-cases/supply-options/create-supply-option.use-case.js';
import { DeleteSupplyOptionUseCase } from '../application/use-cases/supply-options/delete-supply-option.use-case.js';
import { ListSupplyOptionsUseCase } from '../application/use-cases/supply-options/list-supply-options.use-case.js';
import { UpdateSupplyOptionUseCase } from '../application/use-cases/supply-options/update-supply-option.use-case.js';
import { CreateTransportUseCase } from '../application/use-cases/transports/create-transport.use-case.js';
import { ListTransportsUseCase } from '../application/use-cases/transports/list-transports.use-case.js';
import { UpdateTransportUseCase } from '../application/use-cases/transports/update-transport.use-case.js';
import { CreateUserUseCase } from '../application/use-cases/users/create-user.use-case.js';
import { ListUsersUseCase } from '../application/use-cases/users/list-users.use-case.js';
import { UpdateUserUseCase } from '../application/use-cases/users/update-user.use-case.js';
import { MongooseActivityRepository } from '../infrastructure/database/mongoose/repositories/mongoose-activity.repository.js';
import { MongooseStayRepository } from '../infrastructure/database/mongoose/repositories/mongoose-stay.repository.js';
import { MongooseSupplyOptionRepository } from '../infrastructure/database/mongoose/repositories/mongoose-supply-option.repository.js';
import { MongooseTransportRepository } from '../infrastructure/database/mongoose/repositories/mongoose-transport.repository.js';
import { MongooseUserRepository } from '../infrastructure/database/mongoose/repositories/mongoose-user.repository.js';
import { CryptoIdGenerator } from '../infrastructure/id/crypto-id-generator.js';
import { ActivityController } from '../presentation/http/controllers/activity.controller.js';
import { StayController } from '../presentation/http/controllers/stay.controller.js';
import { SupplyOptionController } from '../presentation/http/controllers/supply-option.controller.js';
import { TransportController } from '../presentation/http/controllers/transport.controller.js';
import { UserController } from '../presentation/http/controllers/user.controller.js';

export interface Container {
  activityController: ActivityController;
  stayController: StayController;
  supplyOptionController: SupplyOptionController;
  transportController: TransportController;
  userController: UserController;
}

export function buildContainer(): Container {
  const activityRepository = new MongooseActivityRepository();
  const stayRepository = new MongooseStayRepository();
  const supplyOptionRepository = new MongooseSupplyOptionRepository();
  const transportRepository = new MongooseTransportRepository();
  const userRepository = new MongooseUserRepository();
  const idGenerator = new CryptoIdGenerator();

  return {
    activityController: new ActivityController(
      new ListActivitiesUseCase(activityRepository, supplyOptionRepository),
      new CreateActivityUseCase(activityRepository, supplyOptionRepository, idGenerator),
      new UpdateActivityUseCase(activityRepository, supplyOptionRepository),
    ),
    stayController: new StayController(
      new ListStaysUseCase(stayRepository, supplyOptionRepository),
      new CreateStayUseCase(stayRepository, supplyOptionRepository, idGenerator),
      new UpdateStayUseCase(stayRepository, supplyOptionRepository),
      new ListStayOptionsUseCase(supplyOptionRepository),
      new CreateAmenityUseCase(supplyOptionRepository, idGenerator),
    ),
    supplyOptionController: new SupplyOptionController(
      new ListSupplyOptionsUseCase(supplyOptionRepository),
      new CreateSupplyOptionUseCase(supplyOptionRepository, idGenerator),
      new UpdateSupplyOptionUseCase(supplyOptionRepository),
      new DeleteSupplyOptionUseCase(supplyOptionRepository),
    ),
    transportController: new TransportController(
      new ListTransportsUseCase(transportRepository, supplyOptionRepository),
      new CreateTransportUseCase(transportRepository, supplyOptionRepository, idGenerator),
      new UpdateTransportUseCase(transportRepository, supplyOptionRepository),
    ),
    userController: new UserController(
      new ListUsersUseCase(userRepository),
      new CreateUserUseCase(userRepository, idGenerator),
      new UpdateUserUseCase(userRepository),
    ),
  };
}
