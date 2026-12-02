import { loadProduct } from '../../../src/features/product-detail/server';
import { notFound } from 'next/navigation';
import { ProductScreen, productMetadata } from '../../../src/features/product-detail';
import { requestLocale } from '../../../src/shared/i18n/request-locale';
type Props = { params: Promise<{ id: string }> };
export async function generateMetadata({ params }: Props) {
  return productMetadata(await loadProduct((await params).id), await requestLocale());
}
export default async function ProductPage({ params }: Props) {
  const product = await loadProduct((await params).id);
  if (!product) notFound();
  return <ProductScreen initial={product} />;
}
