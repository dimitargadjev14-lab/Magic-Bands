/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import Home from '../app/page';
import { Providers } from './providers';

test('composes the page through providers and real query/repository layers', async () => {
  globalThis.fetch = jest.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve([]) });
  const view = render(
    <Providers>
      <Home />
    </Providers>,
  );
  expect(await screen.findByText('Няма намерени гривни.')).toBeInTheDocument();
  view.rerender(
    <Providers>
      <Home />
    </Providers>,
  );
  expect(globalThis.fetch).toHaveBeenCalledTimes(1);
});
