import type { RequestHandler } from 'express';
import type { CreateSupplyOptionUseCase } from '../../../application/use-cases/supply-options/create-supply-option.use-case.js';
import type { DeleteSupplyOptionUseCase } from '../../../application/use-cases/supply-options/delete-supply-option.use-case.js';
import type { ListSupplyOptionsUseCase } from '../../../application/use-cases/supply-options/list-supply-options.use-case.js';
import type { UpdateSupplyOptionUseCase } from '../../../application/use-cases/supply-options/update-supply-option.use-case.js';
import {
  createSupplyOptionBodySchema,
  supplyOptionIdParamSchema,
  updateSupplyOptionBodySchema,
} from '../schemas/supply-option.schemas.js';

export class SupplyOptionController {
  constructor(
    private readonly listSupplyOptionsUseCase: ListSupplyOptionsUseCase,
    private readonly createSupplyOptionUseCase: CreateSupplyOptionUseCase,
    private readonly updateSupplyOptionUseCase: UpdateSupplyOptionUseCase,
    private readonly deleteSupplyOptionUseCase: DeleteSupplyOptionUseCase,
  ) {}

  list: RequestHandler = async (_request, response) => {
    const options = await this.listSupplyOptionsUseCase.execute();
    response.status(200).json({ data: options });
  };

  create: RequestHandler = async (request, response) => {
    const input = createSupplyOptionBodySchema.parse(request.body);
    const option = await this.createSupplyOptionUseCase.execute(input);
    response.status(201).json({ data: option });
  };

  update: RequestHandler = async (request, response) => {
    const { id } = supplyOptionIdParamSchema.parse(request.params);
    const input = updateSupplyOptionBodySchema.parse(request.body);
    const option = await this.updateSupplyOptionUseCase.execute(id, input.name);
    response.status(200).json({ data: option });
  };

  remove: RequestHandler = async (request, response) => {
    const { id } = supplyOptionIdParamSchema.parse(request.params);
    const result = await this.deleteSupplyOptionUseCase.execute(id);
    response.status(200).json({ data: result });
  };
}
