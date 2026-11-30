import type { LoggerService } from '@nestjs/common';

/** Allowlisted events only: Nest errors may include SQL, URLs, credentials and customer data. */
export class SafeLogger implements LoggerService {
  log() {
    process.stdout.write(JSON.stringify({ event: 'application_info' }) + '\n');
  }
  error() {
    console.error(JSON.stringify({ event: 'application_error' }));
  }
  warn(message: unknown) {
    console.warn(
      JSON.stringify({
        event: message === 'Order worker will retry' ? 'order_worker_retry' : 'application_warning',
      }),
    );
  }
}
