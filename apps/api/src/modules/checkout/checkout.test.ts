import 'reflect-metadata';
import {
  checkoutInput,
  checkoutQuote,
  checkoutKey,
  checkoutId,
  orderRow,
} from '../../../../../test/fixtures/checkout';
import { managedProduct } from '../../../../../test/fixtures/product';
import { CheckoutController } from './api/checkout.controller';
import { CheckoutService } from './application/checkout.service';
import { OrderStore, OrderMailer } from './application/order.store';
import { QuoteCartService } from '../cart/application/quote-cart.service';
import { CartStore } from '../cart/application/cart.store';
import { ShippingService } from '../shipping/application/shipping.service';
import { ShippingGateway } from '../shipping/application/shipping.gateway';
import { SessionService } from '../identity/application/session.service';
import type {
  SessionStore,
  PasswordCodec,
  IdentityMailer,
} from '../identity/application/session.store';
import { CheckoutModule } from './checkout.module';
import { orderReceipt } from './infrastructure/order.mapper';
import { OrderWorker } from './application/order-worker.service';
import { Logger } from '@nestjs/common';
class Store extends OrderStore {
  saveQuote = jest.fn().mockResolvedValue(undefined);
  place = jest.fn().mockResolvedValue(orderReceipt(orderRow));
  receipt = jest.fn().mockResolvedValue(orderReceipt(orderRow));
  cancel = jest.fn().mockResolvedValue(orderReceipt({ ...orderRow, status: 'cancelled' }));
  expire = jest.fn().mockResolvedValue(undefined);
  claimMail = jest.fn().mockResolvedValue(null);
  finishMail = jest.fn().mockResolvedValue(undefined);
}
class Cart extends CartStore {
  products = jest.fn().mockResolvedValue([managedProduct]);
}
class Shipping extends ShippingGateway {
  cities = jest.fn();
  offices = jest.fn();
  calculate = jest.fn().mockResolvedValue({ mode: 'demo', shippingCents: 300 });
}
const job = {
  id: 'event',
  lease: 'lease',
  attempts: 1,
  event: 'created' as const,
  input: checkoutInput,
  receipt: orderReceipt(orderRow),
};
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});
test('quote binds authenticated customer on server, handles expired sessions, validates inputs and detects price changes during shipping lookup', async () => {
  const store = new Store();
  const cart = new QuoteCartService(new Cart());
  const shipping = new ShippingService(new Shipping(), cart);
  const sessions = new SessionService(
    {} as SessionStore,
    {} as PasswordCodec,
    {} as IdentityMailer,
  );
  const auth = jest.spyOn(sessions, 'authenticate').mockResolvedValue({
    id: checkoutKey,
    email: 'buyer@example.test',
    role: 'customer',
    locale: 'bg',
  });
  const service = new CheckoutService(store, shipping, cart, sessions);
  const controller = new CheckoutController(service);
  expect(() => controller.quote({ ...checkoutInput, totalCents: 1 })).toThrow('INVALID_CHECKOUT');
  const quote = await controller.quote(checkoutInput);
  expect(quote.totalCents).toBe(450);
  expect(store.saveQuote).toHaveBeenLastCalledWith(expect.objectContaining({ customerId: null }));
  await controller.quote(checkoutInput, 'magic_session=token');
  expect(store.saveQuote).toHaveBeenLastCalledWith(
    expect.objectContaining({ customerId: checkoutKey }),
  );
  await controller.place({ key: checkoutKey, quoteId: checkoutId }, 'other=cookie');
  expect(store.place).toHaveBeenCalledWith({ key: checkoutKey, quoteId: checkoutId }, null);
  await controller.place({ key: checkoutKey, quoteId: checkoutId }, 'magic_session=token');
  await controller.receipt({ key: checkoutKey });
  await controller.cancel({ key: checkoutKey });
  expect(store.cancel).toHaveBeenCalledWith(checkoutKey);
  auth.mockRejectedValueOnce(new Error('SESSION_EXPIRED'));
  await expect(controller.quote(checkoutInput, 'magic_session=expired')).rejects.toThrow(
    'SESSION_EXPIRED',
  );
  jest.spyOn(shipping, 'quote').mockResolvedValue(checkoutQuote);
  jest
    .spyOn(cart, 'quote')
    .mockResolvedValueOnce({ lines: [], currency: 'EUR', subtotalCents: 150, valid: false })
    .mockResolvedValueOnce({ lines: [], currency: 'EUR', subtotalCents: 151, valid: true });
  await expect(service.quote(checkoutInput)).rejects.toThrow('CART_CHANGED');
  await expect(service.quote(checkoutInput)).rejects.toThrow('CART_CHANGED');
  expect(Reflect.getMetadata('controllers', CheckoutModule)).toContain(CheckoutController);
});
test('worker leases bounded batches, retries failures, prevents overlapping execution and shuts down timer', async () => {
  jest.useFakeTimers();
  const store = new Store();
  class Mailer extends OrderMailer {
    send = jest.fn().mockResolvedValue(undefined);
  }
  const mailer = new Mailer();
  const worker = new OrderWorker(store, mailer);
  store.claimMail.mockResolvedValueOnce(job).mockResolvedValueOnce(job).mockResolvedValueOnce(null);
  mailer.send.mockRejectedValueOnce(new Error('SMTP down'));
  await worker.run();
  expect(store.finishMail.mock.calls.map((c) => c[1])).toEqual([false, true]);
  store.claimMail.mockResolvedValue(job);
  await worker.run();
  expect(mailer.send).toHaveBeenCalledTimes(12);
  let done: () => void = () => undefined;
  store.expire.mockImplementationOnce(
    () =>
      new Promise<void>((resolve) => {
        done = resolve;
      }),
  );
  const pending = worker.run();
  await worker.run();
  done();
  await pending;
  const warn = jest.spyOn(Logger, 'warn').mockImplementation(() => undefined);
  store.expire.mockRejectedValueOnce(new Error('database down'));
  await worker.run();
  expect(warn).toHaveBeenCalledWith('Order worker will retry', 'OrderWorker');
  const run = jest.spyOn(worker, 'run').mockResolvedValue();
  worker.onModuleInit();
  jest.advanceTimersByTime(10000);
  expect(run).toHaveBeenCalledTimes(1);
  worker.onModuleDestroy();
  jest.advanceTimersByTime(10000);
  expect(run).toHaveBeenCalledTimes(1);
});
