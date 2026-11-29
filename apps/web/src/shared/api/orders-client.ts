import { orderDetailSchema, orderListSchema } from '@magic/contracts';
import type { GridQuery, OrderCommand } from '@magic/contracts';
export function createOrdersClient(admin: boolean) {
  const base = `${process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4100'}${admin ? '/admin' : ''}/orders`;
  async function request(path: string, signal?: AbortSignal, body?: OrderCommand) {
    const response = await fetch(`${base}${path}`, {
      method: body ? 'POST' : 'GET',
      credentials: 'include',
      cache: 'no-store',
      signal,
      headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!response.ok) throw new Error(`ORDERS_${response.status}`);
    return response.json();
  }
  return {
    list: async (input: GridQuery, signal?: AbortSignal) =>
      orderListSchema.parse(
        await request(
          `?${new URLSearchParams(Object.entries(input).map(([k, v]) => [k, String(v)]))}`,
          signal,
        ),
      ),
    detail: async (id: string, signal?: AbortSignal) =>
      orderDetailSchema.parse(await request(`/${id}`, signal)),
    change: async (id: string, command: OrderCommand) =>
      orderDetailSchema.parse(await request(`/${id}`, undefined, command)),
  };
}
