import { Inject, Injectable } from '@nestjs/common';
import { ManagementStore } from './management.store';
import type { Audience } from './management.store';
import * as operations from './management.use-cases';
@Injectable()
export class ManagementFacade {
  private readonly dependencies: { store: ManagementStore };
  constructor(@Inject(ManagementStore) store: ManagementStore) {
    this.dependencies = { store };
  }
  list(input: unknown, audience: Audience) {
    return operations.list(this.dependencies, input, audience);
  }
  detail(id: string, audience: Audience) {
    return operations.detail(this.dependencies, id, audience);
  }
  cancelOwn(id: string, actorId: string, input: unknown) {
    return operations.cancelOwn(this.dependencies, id, actorId, input);
  }
  change(id: string, actorId: string, input: unknown) {
    return operations.change(this.dependencies, id, actorId, input);
  }
}
