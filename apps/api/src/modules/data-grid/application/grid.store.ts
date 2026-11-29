import type { GridKind, GridQuery, GridResult } from '@magic/contracts';
export abstract class GridStore {
  abstract read(kind: GridKind, query: GridQuery): Promise<GridResult<GridKind>>;
}
