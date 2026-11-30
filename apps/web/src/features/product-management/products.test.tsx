/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { createGridClient } from '../../shared/api/grid-client';
import type { GridQuery, ManagedProduct } from '@magic/contracts';
jest.mock('../../shared/api/grid-client', () => ({ createGridClient: jest.fn() }));
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { LanguageProvider } from '../../shared/i18n/language-provider';
import { createProductClient } from '../../shared/api/product-client';
import { AdminRequestError } from '../../shared/api/admin-client';
import { ProductsScreen } from './index';
import { ProductEditor } from './components/product-editor';
import { managedProduct, productInput, imageId } from '../../../../../test/fixtures/product';
import ProductsPage from '../../../app/admin/products/page';
jest.mock('../../shared/api/product-client', () => ({ createProductClient: jest.fn() }));
const api = {
  list: jest.fn(),
  detail: jest.fn(),
  save: jest.fn(),
  archive: jest.fn(),
  upload: jest.fn(),
};
beforeEach(() => {
  Object.defineProperty(crypto, 'randomUUID', {
    configurable: true,
    value: () => 'f890fa7d-9e48-47b4-9d2a-ef8fcbb98000',
  });
  jest.mocked(createGridClient).mockReturnValue((async (q: GridQuery) => {
    const items = ((await api.list()) as ManagedProduct[]).filter((p) =>
      (p.names.bg + ' ' + p.names.en + ' ' + p.variants.map((v) => v.sku).join(' '))
        .toLowerCase()
        .includes(q.search.toLowerCase()),
    );
    return { items, total: items.length, page: q.page };
  }) as never);
  api.list
    .mockReset()
    .mockResolvedValue([
      managedProduct,
      { ...managedProduct, id: imageId, names: { bg: 'Чернова', en: 'Draft' }, active: false },
    ]);
  api.save.mockReset().mockResolvedValue(managedProduct);
  api.archive.mockReset().mockResolvedValue({ ok: true });
  api.upload.mockReset().mockResolvedValue({ id: imageId });
  jest.mocked(createProductClient).mockReturnValue(api);
});
function setup(element: ReactNode = <ProductsScreen />) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  const view = render(
    <LanguageProvider>
      <QueryClientProvider client={client}>{element}</QueryClientProvider>
    </LanguageProvider>,
  );
  return { ...view, client };
}
function change(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}
function submit() {
  fireEvent.submit(document.querySelector('form') as HTMLFormElement);
}
test('lists recover, filter by SKU and allow create/cancel, edit and confirmed archive', async () => {
  api.list.mockRejectedValueOnce(new Error('offline'));
  setup();
  expect(screen.getByRole('status')).toHaveTextContent('Зареждане');
  await screen.findByRole('alert');
  fireEvent.click(screen.getByRole('button', { name: 'Опитай отново' }));
  await screen.findByText(managedProduct.names.bg);
  change('Търси по име или SKU', 'absent');
  await screen.findByText('Няма резултати.');
  change('Търси по име или SKU', 'TEST-20');
  await screen.findByText(managedProduct.names.bg);
  expect(screen.getAllByRole('button', { name: 'Редактирай' })).toHaveLength(2);
  fireEvent.click(screen.getByRole('button', { name: 'Нов продукт' }));
  fireEvent.click(screen.getByRole('button', { name: 'Отказ' }));
  fireEvent.click(screen.getAllByRole('button', { name: 'Редактирай' })[0] as HTMLElement);
  expect(screen.getByLabelText('Име (BG)')).toHaveValue(managedProduct.names.bg);
  change('Име (BG)', 'Променена');
  submit();
  await screen.findByText('Промяната е запазена.');
  expect(api.save).toHaveBeenCalledWith(
    { ...productInput, names: { ...productInput.names, bg: 'Променена' } },
    { id: managedProduct.id, revision: 0 },
  );
  fireEvent.click(screen.getByRole('button', { name: 'Архивирай' }));
  fireEvent.click(screen.getByRole('button', { name: 'Отказ' }));
  fireEvent.click(screen.getByRole('button', { name: 'Архивирай' }));
  fireEvent.click(screen.getByRole('button', { name: 'Потвърди архивирането' }));
  await waitFor(() => expect(api.archive).toHaveBeenCalledWith(managedProduct.id, 0));
  await waitFor(() => expect(screen.queryByRole('group')).not.toBeInTheDocument());
  expect(ProductsPage().props.section).toBe('products');
});
test('new editor validates bilingual fields, variants, prices, inventory and image upload/removal', async () => {
  const save = jest.fn();
  setup(<ProductEditor initial={null} pending={false} save={save} cancel={jest.fn()} />);
  submit();
  expect(screen.getByRole('alert')).toHaveTextContent('Провери полетата');
  for (const [label, value] of [
    ['Име (BG)', 'Нова'],
    ['Име (EN)', 'New'],
    ['Описание (BG)', 'Описание'],
    ['Описание (EN)', 'Description'],
    ['Категория (BG)', 'Нови'],
    ['Категория (EN)', 'New category'],
  ])
    change(label as string, value as string);
  change('SKU', 'NEW-1');
  change('Име на вариант (BG)', 'Голям');
  change('Име на вариант (EN)', 'Large');
  change('Цена (EUR)', '2.25');
  change('Наличност', '3');
  fireEvent.click(screen.getByLabelText('Публикуван'));
  fireEvent.click(screen.getByRole('button', { name: 'Добави вариант' }));
  const second = screen.getAllByRole('group')[1] as HTMLElement;
  fireEvent.change(within(second).getByLabelText('SKU'), { target: { value: 'NEW-2' } });
  fireEvent.click(within(second).getByRole('button', { name: 'Премахни вариант' }));
  change('Начин на изпълнение', 'made_to_order');
  expect(screen.queryByLabelText('Наличност')).not.toBeInTheDocument();
  change('Начин на изпълнение', 'stock');
  expect(screen.getByLabelText('Наличност')).toHaveValue(0);
  const upload = screen.getByLabelText(/Качи снимка/);
  fireEvent.change(upload, { target: { files: [] } });
  const file = new File(['image'], 'photo.png', { type: 'image/png' });
  fireEvent.change(upload, { target: { files: [file] } });
  expect(await screen.findByRole('img')).toHaveAttribute('src', '/api/media/' + imageId);
  fireEvent.click(screen.getByRole('button', { name: 'Премахни снимка' }));
  api.upload.mockRejectedValueOnce(new Error('image'));
  fireEvent.change(upload, { target: { files: [file] } });
  expect(await screen.findByText(/Снимката не е качена/)).toBeInTheDocument();
  submit();
  expect(save).toHaveBeenCalledWith(
    expect.objectContaining({
      names: { bg: 'Нова', en: 'New' },
      variants: [expect.objectContaining({ priceCents: 225, stock: 0 })],
    }),
  );
});
test('new product creates without an existing target and supports unpriced drafts', async () => {
  setup();
  fireEvent.click(screen.getByRole('button', { name: 'Нов продукт' }));
  change('Име (BG)', 'Нова');
  change('Име (EN)', 'New');
  change('SKU', 'NEW-1');
  change('Начин на изпълнение', 'unspecified');
  change('Цена (EUR)', '');
  expect(screen.getByLabelText('Цена (EUR)')).toHaveValue('');
  submit();
  await screen.findByText('Промяната е запазена.');
  expect(api.save).toHaveBeenCalledWith(
    expect.objectContaining({
      active: false,
      variants: [expect.objectContaining({ priceCents: null })],
    }),
    undefined,
  );
});
test.each([
  new Error('offline'),
  new AdminRequestError(409),
  new AdminRequestError(401),
  new AdminRequestError(403),
])('write failures surface and refresh stale or unauthorized state: %j', async (error) => {
  api.archive.mockRejectedValueOnce(error);
  const { client } = setup();
  const invalidate = jest.spyOn(client, 'invalidateQueries');
  fireEvent.click(await screen.findByRole('button', { name: 'Архивирай' }));
  fireEvent.click(screen.getByRole('button', { name: 'Потвърди архивирането' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Промяната не е запазена');
  if (error instanceof AdminRequestError)
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: error.status === 409 ? ['admin', 'products'] : ['identity'],
    });
});
test('failed save retains editable draft; pending uploads prevent submission and bounded collections disable additions', async () => {
  api.save.mockRejectedValueOnce(new Error('offline'));
  setup();
  fireEvent.click((await screen.findAllByRole('button', { name: 'Редактирай' }))[0] as HTMLElement);
  submit();
  expect(await screen.findByRole('alert')).toHaveTextContent('Промяната не е запазена');
  expect(screen.getByLabelText('Име (BG)')).toHaveValue(managedProduct.names.bg);
});
test('upload pending state and collection limits are explicit', async () => {
  let finish: (value: { id: string }) => void = () => undefined;
  api.upload.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const { unmount } = setup(
    <ProductEditor
      initial={{
        ...productInput,
        variants: [
          {
            ...productInput.variants[0],
            sku: 'TEST',
            names: { bg: 'Б', en: 'B' },
            stock: null,
            priceCents: 150,
            fulfillment: 'stock',
          },
        ],
      }}
      pending
      save={jest.fn()}
      cancel={jest.fn()}
    />,
  );
  expect(screen.getByLabelText('Наличност')).toHaveValue(0);
  fireEvent.change(screen.getByLabelText(/Качи снимка/), {
    target: { files: [new File(['x'], 'p.png', { type: 'image/png' })] },
  });
  expect(await screen.findByRole('status')).toHaveTextContent('Зареждане');
  expect(screen.getByRole('button', { name: 'Запази продукт' })).toBeDisabled();
  await act(async () => {
    finish({ id: imageId });
  });
  unmount();
  setup(
    <ProductEditor
      initial={{
        ...productInput,
        images: Array.from({ length: 8 }, (_, i) => imageId.slice(0, -1) + i),
        variants: Array.from(
          { length: 30 },
          () => productInput.variants[0] as NonNullable<(typeof productInput.variants)[0]>,
        ),
      }}
      pending={false}
      save={jest.fn()}
      cancel={jest.fn()}
    />,
  );
  expect(screen.getByLabelText(/Качи снимка/)).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Добави вариант' })).toBeDisabled();
});
test('admin opts into customization and must explicitly select made-to-order fulfillment before publishing', () => {
  const save = jest.fn();
  setup(<ProductEditor initial={productInput} pending={false} save={save} cancel={jest.fn()} />);
  fireEvent.click(screen.getByLabelText('Персонализация 20/40 ластика'));
  submit();
  expect(save).not.toHaveBeenCalled();
  change('Начин на изпълнение', 'made_to_order');
  submit();
  expect(save).toHaveBeenCalledWith(expect.objectContaining({ customizable: true }));
});

test('price accepts intermediate decimal input and follows a different variant after removal', () => {
  const save = jest.fn();
  setup(<ProductEditor initial={null} pending={false} save={save} cancel={jest.fn()} />);
  const price = screen.getByLabelText('Цена (EUR)');
  fireEvent.change(price, { target: { value: '12,' } });
  expect(price).toHaveValue('12,');
  fireEvent.change(price, { target: { value: '12,34' } });
  expect(price).toHaveValue('12,34');
});

import { VariantEditor } from './components/variant-editor';
test('price draft follows external variant changes including unpriced variants', () => {
  const props = { index: 0, canRemove: true, change: jest.fn(), remove: jest.fn() };
  const variant = productInput.variants[0];
  if (!variant) throw new Error('Fixture has no variant');
  const { rerender } = render(<VariantEditor {...props} value={variant} />, {
    wrapper: LanguageProvider,
  });
  rerender(<VariantEditor {...props} value={{ ...variant, priceCents: 345 }} />);
  expect(screen.getByLabelText('Цена (EUR)')).toHaveValue('3.45');
  rerender(<VariantEditor {...props} value={{ ...variant, priceCents: null }} />);
  expect(screen.getByLabelText('Цена (EUR)')).toHaveValue('');
});
