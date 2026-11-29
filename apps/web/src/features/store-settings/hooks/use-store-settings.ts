import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createSettingsClient } from '../../../shared/api/settings-client';
import { AdminRequestError } from '../../../shared/api/admin-client';
import { createSettingsRepository } from '../api/settings.repository';

export function useStoreSettings() {
  const [repository] = useState(() => createSettingsRepository(createSettingsClient()));
  const client = useQueryClient();
  const query = useQuery({
    queryKey: ['store-settings'],
    queryFn: ({ signal }) => repository.read(signal),
    retry: false,
  });
  const save = useMutation({
    mutationFn: repository.save,
    onSuccess: (settings) => {
      client.setQueryData(['store-settings'], settings);
    },
    onError: async (error) => {
      if (error instanceof AdminRequestError && [401, 403].includes(error.status))
        await client.invalidateQueries({ queryKey: ['identity'] });
    },
  });
  return { query, save };
}
