import type { Product } from '@magic/contracts';

export function ProductCard({ product }: { product: Product }) {
  return (
    <article className="product-card">
      <div className="bracelet" aria-hidden="true">
        ✳
      </div>
      <p className="eyebrow">Ръчна изработка</p>
      <h2>{product.name}</h2>
      <p>
        {new Intl.NumberFormat('bg-BG', { style: 'currency', currency: product.currency }).format(
          product.priceCents / 100,
        )}
      </p>
    </article>
  );
}
