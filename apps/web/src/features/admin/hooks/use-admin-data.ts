import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Role } from '@magic/contracts';
import { AdminRequestError, createAdminClient } from '../../../shared/api/admin-client';
import { createAdminRepository } from '../api/admin.repository';

export function useAdminData(section: 'overview' | 'accounts' | 'audit') {
  const [repository] = useState(() => createAdminRepository(createAdminClient()));
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const client = useQueryClient();
  const overview = useQuery({
    queryKey: ['admin', 'overview'],
    queryFn: ({ signal }) => repository.overview(signal),
    enabled: section === 'overview',
    retry: false,
  });
  const accounts = useQuery({
    queryKey: ['admin', 'accounts', search, page],
    queryFn: ({ signal }) => repository.accounts(search, page, signal),
    enabled: section === 'accounts',
    retry: false,
  });
  const audit = useQuery({
    queryKey: ['admin', 'audit'],
    queryFn: ({ signal }) => repository.audit(signal),
    enabled: section === 'audit',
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
  return {
    overview,
    accounts,
    audit,
    search,
    page,
    setPage,
    filter: (value: string) => {
      setSearch(value);
      setPage(1);
    },
    change,
  };
}
