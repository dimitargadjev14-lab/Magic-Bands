import { cartItemKey, customizationPrice } from '@magic/contracts';
import type { CartItem, CartQuote, ManagedProduct, QuoteLine } from '@magic/contracts';
export function quoteLine(item: CartItem, product: ManagedProduct | undefined): QuoteLine {
  const variant = product?.variants.find((v) => v.sku === item.sku);
  const line: QuoteLine = emptyLine(item, product);

  if (
    !product?.active ||
    !variant ||
    variant.priceCents === null ||
    variant.fulfillment === 'unspecified'
  )
    return { ...line, issue: 'unavailable' };
  const custom = item.customization;
  if (
    Boolean(product.customizable) !== Boolean(custom) ||
    (custom && variant.fulfillment !== 'made_to_order')
  )
    return { ...line, issue: 'configuration' };
  line.unitCents = custom ? customizationPrice(custom) : variant.priceCents;
  line.available = variant.fulfillment === 'stock' ? (variant.stock ?? 0) : 99;
  if (item.quantity > line.available) line.issue = 'quantity';
  return line;
}
export function quoteCart(items: CartItem[], products: ManagedProduct[]): CartQuote {
  const lines = items.map((item) =>
    quoteLine(
      item,
      products.find((p) => p.id === item.productId),
    ),
  );
  return {
    lines,
    currency: 'EUR',
    valid: lines.length > 0 && lines.every((line) => line.issue === null),
    subtotalCents: lines.reduce((total, line) => total + line.unitCents * line.item.quantity, 0),
  };
}

function emptyLine(item: CartItem, product: ManagedProduct | undefined): QuoteLine {
  const variant = product?.variants.find((v) => v.sku === item.sku);
  return {
    key: cartItemKey(item),
    item,
    names: product?.names ?? { bg: item.sku, en: item.sku },
    imageId: product?.images[0] ?? null,
    variantNames: variant?.names ?? { bg: '', en: '' },
    unitCents: 0,
    available: 0,
    issue: null,
  };
}
