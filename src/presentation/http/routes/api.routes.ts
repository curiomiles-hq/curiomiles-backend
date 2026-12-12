import { Router } from 'express';

import type { DestinationController } from '../controllers/destination.controller.js';
import type {
  CityController,
  CountryController,
  CurrencyController,
  RegionController,
} from '../controllers/reference.controller.js';
import type { UserController } from '../controllers/user.controller.js';
import { createDestinationRouter } from './destination.routes.js';
import {
  createCityRouter,
  createCountryRouter,
  createCurrencyRouter,
  createRegionRouter,
} from './reference.routes.js';
import { createUserRouter } from './user.routes.js';

export interface ApiControllers {
  userController: UserController;
  regionController: RegionController;
  countryController: CountryController;
  cityController: CityController;
  currencyController: CurrencyController;
  destinationController: DestinationController;
}

export function createApiRouter(controllers: ApiControllers): Router {
  const router = Router();

  router.use('/users', createUserRouter(controllers.userController));
  router.use('/regions', createRegionRouter(controllers.regionController));
  router.use('/countries', createCountryRouter(controllers.countryController));
  router.use('/cities', createCityRouter(controllers.cityController));
  router.use('/currencies', createCurrencyRouter(controllers.currencyController));
  router.use('/destinations', createDestinationRouter(controllers.destinationController));

  return router;
}
