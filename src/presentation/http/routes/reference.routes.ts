import { Router } from 'express';

import type {
  CityController,
  CountryController,
  CurrencyController,
  RegionController,
} from '../controllers/reference.controller.js';

export function createRegionRouter(controller: RegionController): Router {
  const router = Router();

  router.get('/', controller.list);
  router.post('/', controller.create);
  router.get('/:id/countries', controller.listCountries);
  router.get('/:id', controller.getById);

  return router;
}

export function createCountryRouter(controller: CountryController): Router {
  const router = Router();

  router.get('/', controller.list);
  router.get('/:id/cities', controller.listCities);
  router.get('/:id', controller.getById);

  return router;
}

export function createCityRouter(controller: CityController): Router {
  const router = Router();

  router.get('/', controller.list);
  router.get('/near', controller.nearby);
  router.post('/', controller.create);
  router.patch('/:id', controller.update);
  router.delete('/:id', controller.delete);
  router.get('/:id', controller.getById);

  return router;
}

export function createCurrencyRouter(controller: CurrencyController): Router {
  const router = Router();

  router.get('/', controller.list);
  router.post('/', controller.create);
  router.get('/:id', controller.getById);

  return router;
}
