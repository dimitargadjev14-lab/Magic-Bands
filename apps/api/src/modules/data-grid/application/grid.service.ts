import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { gridQuerySchema } from '@magic/contracts';
import type { GridKind } from '@magic/contracts';
import { GridStore } from './grid.store';
@Injectable()
export class GridService {
  constructor(@Inject(GridStore) private readonly store: GridStore) {}
  read(kind: GridKind, input: unknown) {
    const parsed = gridQuerySchema.safeParse(input);
    if (!parsed.success) throw new BadRequestException('INVALID_GRID_QUERY');
    const filters =
      kind === 'products'
        ? ['all', 'published', 'draft']
        : ['all', 'customer', 'admin', 'superadmin'];
    if (!filters.includes(parsed.data.filter)) throw new BadRequestException('INVALID_GRID_FILTER');
    return this.store.read(kind, parsed.data);
  }
}
