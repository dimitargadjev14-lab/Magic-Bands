import { HealthStore } from '../application/health.store';
import { Inject, Injectable } from '@nestjs/common';
import { DatabaseService } from '../../../infrastructure/database.service';
@Injectable()
export class PrismaHealthStore extends HealthStore {
  constructor(@Inject(DatabaseService) private readonly db: DatabaseService) {
    super();
  }
  async ready() {
    try {
      await this.db.$queryRaw`SELECT 1`;
      return true;
    } catch {
      return false;
    }
  }
}
