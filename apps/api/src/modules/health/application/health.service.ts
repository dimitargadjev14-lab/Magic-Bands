import { Inject, Injectable } from '@nestjs/common';
import { HealthStore } from './health.store';
@Injectable()
export class HealthService {
  constructor(@Inject(HealthStore) private readonly store: HealthStore) {}
  ready() {
    return this.store.ready();
  }
}
