import type { CheckoutInput, CheckoutQuote, OrderReceipt, PlaceOrder } from '@magic/contracts';
export type SavedQuote = { input: CheckoutInput; quote: CheckoutQuote; customerId: string | null };
export type MailJob = {
  id: string;
  lease: string;
  attempts: number;
  event: 'created' | 'cancelled' | 'expired';
  input: CheckoutInput;
  receipt: OrderReceipt;
};
export abstract class OrderStore {
  abstract saveQuote(value: SavedQuote): Promise<void>;
  abstract place(input: PlaceOrder, customerId: string | null): Promise<OrderReceipt>;
  abstract receipt(key: string): Promise<OrderReceipt>;
  abstract cancel(key: string): Promise<OrderReceipt>;
  abstract expire(): Promise<void>;
  abstract claimMail(): Promise<MailJob | null>;
  abstract finishMail(job: MailJob, success: boolean): Promise<void>;
}
export abstract class OrderMailer {
  abstract send(job: MailJob): Promise<void>;
}
