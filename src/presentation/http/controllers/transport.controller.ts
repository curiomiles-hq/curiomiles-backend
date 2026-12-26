import type { RequestHandler } from 'express';
import type { CreateTransportUseCase } from '../../../application/use-cases/transports/create-transport.use-case.js';
import type { ListTransportsUseCase } from '../../../application/use-cases/transports/list-transports.use-case.js';
import type { UpdateTransportUseCase } from '../../../application/use-cases/transports/update-transport.use-case.js';
import {
  listTransportsQuerySchema,
  transportBodySchema,
  transportIdParamSchema,
} from '../schemas/transport.schemas.js';

export class TransportController {
  constructor(
    private readonly listTransportsUseCase: ListTransportsUseCase,
    private readonly createTransportUseCase: CreateTransportUseCase,
    private readonly updateTransportUseCase: UpdateTransportUseCase,
  ) {}

  list: RequestHandler = async (request, response) => {
    const query = listTransportsQuerySchema.parse(request.query);
    const result = await this.listTransportsUseCase.execute(query);
    response.status(200).json({ data: result.items, meta: result.meta });
  };

  create: RequestHandler = async (request, response) => {
    const input = transportBodySchema.parse(request.body);
    const transport = await this.createTransportUseCase.execute(input);
    response.status(201).json({ data: transport });
  };

  update: RequestHandler = async (request, response) => {
    const { id } = transportIdParamSchema.parse(request.params);
    const input = transportBodySchema.parse(request.body);
    const transport = await this.updateTransportUseCase.execute(id, input);
    response.status(200).json({ data: transport });
  };
}
