import { Inject, Injectable, Logger } from '@nestjs/common';
import type { OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { OrderMailer, OrderStore } from './order.store';

@Injectable()
export class OrderWorker implements OnModuleInit, OnModuleDestroy {
  private timer?: ReturnType<typeof setInterval>;
  private running = false;
  constructor(
    @Inject(OrderStore) private readonly store: OrderStore,
    @Inject(OrderMailer) private readonly mailer: OrderMailer,
  ) {}
  onModuleInit() {
    this.timer = setInterval(() => void this.run(), 10000);
    this.timer.unref();
  }
  onModuleDestroy() {
    clearInterval(this.timer);
  }
  async run() {
    if (this.running) return;
    this.running = true;
    try {
      await this.store.expire();
      for (let count = 0; count < 10; count++) {
        const job = await this.store.claimMail();
        if (!job) break;
        let success = false;
        try {
          await this.mailer.send(job);
          success = true;
        } catch {
          /* Durable retry below. */
        }
        await this.store.finishMail(job, success);
      }
    } catch {
      Logger.warn('Order worker will retry', 'OrderWorker');
    } finally {
      this.running = false;
    }
  }
}
