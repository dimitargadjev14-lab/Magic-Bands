'use client';
import { Button } from '@magic/ui';
import { ProductCard } from '../components/product-card';
import { useCatalog } from '../hooks/use-catalog';

export function CatalogScreen() {
  const catalog = useCatalog();
  return (
    <main>
      <p className="eyebrow">Малки серии · Голямо настроение</p>
      <h1>Цвят за всеки ден.</h1>
      <p>Открий своята ръчно изработена гривна.</p>
      <label className="search">
        Търси гривна
        <input
          type="search"
          value={catalog.search}
          onChange={(event) => catalog.setSearch(event.target.value)}
        />
      </label>
      {catalog.loading && <p role="status">Зареждане на каталога…</p>}
      {catalog.failed && (
        <div role="alert">
          <p>Каталогът не може да бъде зареден.</p>
          <Button onClick={catalog.retry}>Опитай отново</Button>
        </div>
      )}
      {!catalog.loading && !catalog.failed && catalog.products.length === 0 && (
        <p role="status">Няма намерени гривни.</p>
      )}
      <section className="products" aria-label="Гривни">
        {catalog.products.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </section>
      <p className="notice">Развойна версия · Поръчките ще бъдат достъпни в следващ етап.</p>
    </main>
  );
}
