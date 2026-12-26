import type { RequestHandler } from 'express';
import type { CreateAmenityUseCase } from '../../../application/use-cases/stays/create-amenity.use-case.js';
import type { CreateStayUseCase } from '../../../application/use-cases/stays/create-stay.use-case.js';
import type { ListStayOptionsUseCase } from '../../../application/use-cases/stays/list-stay-options.use-case.js';
import type { ListStaysUseCase } from '../../../application/use-cases/stays/list-stays.use-case.js';
import type { UpdateStayUseCase } from '../../../application/use-cases/stays/update-stay.use-case.js';
import {
  createAmenityBodySchema,
  listStaysQuerySchema,
  stayBodySchema,
  stayIdParamSchema,
} from '../schemas/stay.schemas.js';

export class StayController {
  constructor(
    private readonly listStaysUseCase: ListStaysUseCase,
    private readonly createStayUseCase: CreateStayUseCase,
    private readonly updateStayUseCase: UpdateStayUseCase,
    private readonly listStayOptionsUseCase: ListStayOptionsUseCase,
    private readonly createAmenityUseCase: CreateAmenityUseCase,
  ) {}

  list: RequestHandler = async (request, response) => {
    const query = listStaysQuerySchema.parse(request.query);
    const result = await this.listStaysUseCase.execute(query);
    response.status(200).json({ data: result.items, meta: result.meta });
  };

  create: RequestHandler = async (request, response) => {
    const input = stayBodySchema.parse(request.body);
    const stay = await this.createStayUseCase.execute(input);
    response.status(201).json({ data: stay });
  };

  update: RequestHandler = async (request, response) => {
    const { id } = stayIdParamSchema.parse(request.params);
    const input = stayBodySchema.parse(request.body);
    const stay = await this.updateStayUseCase.execute(id, input);
    response.status(200).json({ data: stay });
  };

  listOptions: RequestHandler = async (_request, response) => {
    const options = await this.listStayOptionsUseCase.execute();
    response.status(200).json({ data: options });
  };

  createAmenity: RequestHandler = async (request, response) => {
    const input = createAmenityBodySchema.parse(request.body);
    const amenity = await this.createAmenityUseCase.execute(input.name);
    response.status(201).json({ data: amenity });
  };
}
