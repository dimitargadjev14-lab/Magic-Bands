export class OrderTransitionError extends Error {}
import type { OrderCommand } from '@magic/contracts';
type State = {
  status: string;
  paymentStatus: string;
  shipmentStatus: string;
  expiresAt: Date;
  revision: number;
};
/** Pure rules shared by all administrative writes; persisted revision prevents races. */
export function transition(row: State, command: OrderCommand, now: Date) {
  const fail = () => {
    throw new OrderTransitionError('ORDER_TRANSITION_CONFLICT');
  };
  if (row.revision !== command.revision) fail();
  const allowed: Record<OrderCommand['action'], string[]> = {
    confirm: ['pending'],
    prepare: ['confirmed'],
    ship: ['preparing'],
    deliver: ['shipped'],
    cancel: ['pending', 'confirmed', 'preparing'],
    return: ['shipped', 'delivered'],
    paid: ['delivered', 'returned'],
    refund: ['returned'],
    clear_label: ['confirmed', 'preparing'],
    label: ['confirmed', 'preparing'],
    reconcile: ['confirmed', 'preparing'],
    track: ['confirmed', 'preparing', 'shipped', 'delivered', 'returned'],
  };
  if (!allowed[command.action].includes(row.status)) fail();
  if (row.status === 'pending' && row.expiresAt <= now) fail();
  if (command.restock && command.action !== 'return') fail();
  if (command.shipmentNumber && command.action !== 'reconcile') fail();
  validateShipment(row, command);
  if (command.action === 'paid' && row.paymentStatus !== 'unpaid') fail();
  if (command.action === 'refund' && row.paymentStatus !== 'paid') fail();
  return nextState(row, command);
}

function nextState(row: State, command: OrderCommand) {
  const statuses: Record<string, string> = {
    confirm: 'confirmed',
    prepare: 'preparing',
    ship: 'shipped',
    deliver: 'delivered',
    cancel: 'cancelled',
    return: 'returned',
  };
  return {
    status: statuses[command.action] ?? row.status,
    paymentStatus:
      command.action === 'paid'
        ? 'paid'
        : command.action === 'refund'
          ? 'refunded'
          : row.paymentStatus,
    shipmentStatus:
      command.action === 'clear_label'
        ? 'unprepared'
        : command.action === 'label'
          ? 'uncertain'
          : row.shipmentStatus,
  };
}

function validateShipment(row: State, command: OrderCommand) {
  const fail = () => {
    throw new OrderTransitionError('ORDER_TRANSITION_CONFLICT');
  };
  if (command.action === 'cancel' && row.shipmentStatus !== 'unprepared') fail();
  if (command.action === 'ship' && row.shipmentStatus !== 'ready') fail();
  if (command.action === 'label' && row.shipmentStatus !== 'unprepared') fail();
  if (
    command.action === 'reconcile' &&
    (row.shipmentStatus !== 'uncertain' || !command.shipmentNumber)
  )
    fail();
  if (command.action === 'clear_label' && row.shipmentStatus !== 'uncertain') fail();
  if (command.action === 'track' && row.shipmentStatus !== 'ready') fail();
}
