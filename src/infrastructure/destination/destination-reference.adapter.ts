import type {
  DestinationReference,
  DestinationReferencePort,
} from '../../application/ports/destination-reference.port.js';
import { DestinationModel } from '../database/mongoose/models/destination.model.js';
import { parseObjectId } from '../database/mongoose/object-id.js';

interface DestinationReferenceRow {
  _id: { toString(): string };
  name: string;
}

export class MongooseDestinationReferenceAdapter implements DestinationReferencePort {
  async findByIds(ids: string[]): Promise<DestinationReference[]> {
    const objectIds = ids
      .map((id) => parseObjectId(id))
      .filter((id): id is NonNullable<typeof id> => id !== null);
    if (objectIds.length === 0) return [];
    const rows = await DestinationModel.find({ _id: { $in: objectIds } })
      .select({ _id: 1, name: 1 })
      .lean<DestinationReferenceRow[]>();
    return rows.map((row) => ({ id: row._id.toString(), name: row.name }));
  }
}
