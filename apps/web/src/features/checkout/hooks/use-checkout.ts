'use client';
import { useEffect, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useStore } from 'zustand';
import { checkoutInputSchema } from '@magic/contracts';
import type { OrderReceipt } from '@magic/contracts';
import { useCartState } from '../../cart';
import { useLanguage } from '../../../shared/i18n/use-language';
import { createCheckoutClient } from '../../../shared/api/checkout-client';
import { createCheckoutRepository } from '../api/checkout.repository';
import { checkoutInput, createCheckoutStore } from '../store/checkout.store';
import { readAttempt } from '../store/checkout-attempt';
import type { CheckoutAttempt } from '../store/checkout-attempt';
import { readDraft, writeDraft } from '../store/checkout-draft';
export function useCheckout(owner: string, email = '') {
  const [store] = useState(createCheckoutStore);
  const state = useStore(store);
  const [repository] = useState(() => createCheckoutRepository(createCheckoutClient()));
  const { locale } = useLanguage();
  const cart = useCartState();
  const [attempt, setAttempt] = useState<CheckoutAttempt | null>(null);
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState(false);
  const storageKey = `magic-checkout-${owner}`;
  useEffect(() => {
    try {
      setAttempt(readAttempt(sessionStorage, storageKey));
      const draft = readDraft(sessionStorage, owner);
      if (draft) store.getState().change(draft);
      else if (email) store.getState().change({ email });
    } catch {
      setStorageError(true);
    }
    setReady(true);
  }, [storageKey]);
  useEffect(() => {
    if (!ready) return;
    try {
      writeDraft(sessionStorage, owner, state.fields);
    } catch {
      setStorageError(true);
    }
  }, [ready, owner, state.fields]);
  const items = cart.items.map(({ observedUnitCents: _price, ...item }) => item);
  const input = checkoutInput(state.fields, { items }, locale);
  const cities = useQuery({
    queryKey: ['shipping-cities'],
    queryFn: repository.cities,
    retry: false,
    staleTime: 3600000,
  });
  const offices = useQuery({
    queryKey: ['shipping-offices', state.fields.cityId],
    queryFn: () => repository.offices(state.fields.cityId),
    enabled: state.fields.cityId > 0 && state.fields.kind === 'office',
    retry: false,
    staleTime: 3600000,
  });
  const quote = useMutation({ mutationFn: repository.quote });
  const receipt = useQuery({
    queryKey: ['checkout-receipt', owner, attempt?.key],
    queryFn: () => repository.receipt(attempt?.key ?? ''),
    enabled: ready && attempt !== null,
    retry: false,
  });
  function saveAttempt(value: CheckoutAttempt) {
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(value));
    } catch {
      setStorageError(true);
      throw new Error('CHECKOUT_STORAGE_UNAVAILABLE');
    }
    setAttempt(value);
  }
  function complete(value: OrderReceipt, current: CheckoutAttempt) {
    if (current.completed) return;
    sessionStorage.removeItem(`magic-draft-${owner}`);
    saveAttempt({ ...current, completed: true });
    cart.consume(value.lines.map((line) => line.item));
  }
  useEffect(() => {
    if (receipt.data && attempt && !attempt.completed) {
      try {
        complete(receipt.data, attempt);
      } catch {
        setStorageError(true);
      }
    }
  });
  const place = useMutation({
    mutationFn: async () => {
      const current = attempt ?? {
        key: crypto.randomUUID(),
        quoteId: quote.data?.id ?? '',
        completed: false,
      };
      saveAttempt(current);
      const result = await repository.place({ key: current.key, quoteId: current.quoteId });
      complete(result, current);
      return result;
    },
  });
  const cancel = useMutation({
    mutationFn: () => repository.cancel(attempt?.key ?? ''),
    onSuccess: () => {
      void receipt.refetch();
    },
  });
  // Locale changes translate the review without discarding its prices or form values.
  const sameInput = JSON.stringify({ ...quote.variables, locale }) === JSON.stringify(input);
  const reviewed =
    sameInput && quote.data && new Date(quote.data.expiresAt).getTime() > Date.now()
      ? quote.data
      : null;
  const result = cancel.data ?? receipt.data ?? place.data;
  function reset() {
    try {
      sessionStorage.removeItem(storageKey);
    } catch {
      setStorageError(true);
      return;
    }
    setAttempt(null);
    quote.reset();
    place.reset();
    cancel.reset();
    setStorageError(false);
  }
  return {
    ...state,
    cities,
    offices,
    input,
    quote,
    reviewed,
    place,
    cancel,
    result,
    attempt,
    receipt,
    storageError,
    ready: ready && cart.ready,
    valid: checkoutInputSchema.safeParse(input).success && items.length > 0,
    review: () => quote.mutate(input),
    reset,
  };
}
