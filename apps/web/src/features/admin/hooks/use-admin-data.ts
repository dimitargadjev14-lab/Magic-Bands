import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Role } from '@magic/contracts';
import { AdminRequestError, createAdminClient } from '../../../shared/api/admin-client';
import { createAdminRepository } from '../api/admin.repository';

export function useAdminData(section: 'overview' | 'accounts') {
  const [repository] = useState(() => createAdminRepository(createAdminClient()));
  const client = useQueryClient();
  const overview = useQuery({
    queryKey: ['admin', 'overview'],
    queryFn: ({ signal }) => repository.overview(signal),
    enabled: section === 'overview',
    retry: false,
  });
  const change = useMutation({
    mutationFn: ({ id, role }: { id: string; role: Role }) => repository.changeRole(id, role),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ['identity'] });
      await client.invalidateQueries({ queryKey: ['admin'] });
    },
    onError: async (error) => {
      if (error instanceof AdminRequestError && [401, 403].includes(error.status))
        await client.invalidateQueries({ queryKey: ['identity'] });
    },
  });
  return { overview, change };
}
