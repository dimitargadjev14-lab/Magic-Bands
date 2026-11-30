import { formatDate, formatMoney } from '@magic/contracts';
import { Injectable } from '@nestjs/common';
import { createTransport } from 'nodemailer';
import { OrderMailer } from '../application/order.store';
import type { MailJob } from '../application/order.store';

@Injectable()
export class SmtpOrderMailer extends OrderMailer {
  async send(job: MailJob) {
    const eventLabels = {
      pending: { bg: 'Непотвърдена поръчка', en: 'Pending order' },
      confirmed: { bg: 'Потвърдена поръчка', en: 'Order confirmed' },
      preparing: { bg: 'Подготвяме поръчката', en: 'Preparing order' },
      shipped: { bg: 'Изпратена поръчка', en: 'Order shipped' },
      delivered: { bg: 'Доставена поръчка', en: 'Order delivered' },
      returned: { bg: 'Върната поръчка', en: 'Order returned' },
      created: { bg: 'Приета поръчка', en: 'Order received' },
      cancelled: { bg: 'Отказана поръчка', en: 'Order cancelled' },
      expired: {
        bg: 'Изтекла резервация — поръчката е отменена',
        en: 'Reservation expired — order cancelled',
      },
    };
    const bg = job.input.locale === 'bg';
    const transport = createTransport({
      url: process.env.SMTP_URL ?? 'smtp://127.0.0.1:1025',
      connectionTimeout: 10000,
      socketTimeout: 20000,
    });
    try {
      await transport.sendMail({
        from: process.env.MAIL_FROM ?? 'Magic Bands <no-reply@magic.test>',
        to: job.input.contact.email,
        messageId: `<${job.id.replace(':', '-')}@magic-bands.local>`,
        subject: bg ? 'Magic Bands — поръчка' : 'Magic Bands — order',
        text: [
          job.receipt.mode === 'demo' ? 'DEMO — TEST ORDER' : 'Magic Bands',
          job.receipt.publicNumber,
          eventLabels[job.event][job.input.locale],
          `${bg ? 'Общо с доставка' : 'Total including delivery'}: ${formatMoney(job.receipt.totalCents, job.input.locale)}`,
          bg ? 'Плащане с наложен платеж.' : 'Payment by cash on delivery.',
          ...(job.event === 'created'
            ? [
                `${bg ? 'Резервация до' : 'Reservation until'}: ${formatDate(job.receipt.expiresAt, job.input.locale)}`,
              ]
            : []),
        ].join('\n'),
      });
    } finally {
      transport.close();
    }
  }
}
