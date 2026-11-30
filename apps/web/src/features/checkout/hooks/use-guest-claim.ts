'use client';
import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../auth';
import { createCheckoutClient } from '../../../shared/api/checkout-client';
import { createCheckoutRepository } from '../api/checkout.repository';
import { readAttempt } from '../store/checkout-attempt';
export function useGuestClaim() {
  const auth = useAuth();
  const client = useQueryClient();
  const [key, setKey] = useState<string | null>(null);
  const [repository] = useState(() => createCheckoutRepository(createCheckoutClient()));
  useEffect(() => {
    try {
      setKey(readAttempt(sessionStorage, 'magic-checkout-guest')?.key ?? null);
    } catch {
      setKey(null);
    }
  }, []);
  const claim = useMutation({
    mutationFn: (key: string) => repository.claim(key),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ['orders'] });
    },
  });
  return { key, profile: auth.profile, claim };
}
