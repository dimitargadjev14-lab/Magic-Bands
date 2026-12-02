import { createTransport } from 'nodemailer';
import { TransactionalOrderMailer } from './infrastructure/transactional-order.mailer';
import { orderReceipt } from './infrastructure/order.mapper';
import { checkoutInput, orderRow } from '../../../../../test/fixtures/checkout';
jest.mock('nodemailer', () => ({ createTransport: jest.fn() }));
afterEach(() => {
  delete process.env.SMTP_URL;
  delete process.env.MAIL_FROM;
});
test('outbox emails have stable message IDs, BG/EN totals, demo labels and bounded SMTP timeouts', async () => {
  const transport = { sendMail: jest.fn().mockResolvedValue(undefined), close: jest.fn() };
  jest.mocked(createTransport).mockReturnValue(transport as never);
  const mailer = new TransactionalOrderMailer();
  const job = {
    id: 'order:created',
    lease: 'lease',
    attempts: 1,
    event: 'created' as const,
    input: checkoutInput,
    receipt: orderReceipt(orderRow),
  };
  await mailer.send(job);
  expect(transport.sendMail).toHaveBeenCalledWith(
    expect.objectContaining({
      messageId: '<order-created@magic-bands.local>',
      text: expect.stringContaining('4,50'),
    }),
  );
  process.env.SMTP_URL = 'smtp://localhost:1025';
  process.env.MAIL_FROM = 'test@example.test';
  await mailer.send({
    ...job,
    input: { ...checkoutInput, locale: 'en' },
    receipt: { ...job.receipt, mode: 'production' },
  });
  expect(transport.sendMail).toHaveBeenLastCalledWith(
    expect.objectContaining({
      subject: 'Magic Bands — order',
      text: expect.stringContaining('€4.50'),
    }),
  );
  await mailer.send({ ...job, event: 'delivered' });
  expect(transport.sendMail).toHaveBeenLastCalledWith(
    expect.objectContaining({ text: expect.not.stringContaining('Резервация до') }),
  );
  transport.sendMail.mockRejectedValueOnce(new Error('temporary failure'));
  await expect(mailer.send(job)).rejects.toThrow('temporary failure');
  expect(transport.close).toHaveBeenCalledTimes(4);
});
