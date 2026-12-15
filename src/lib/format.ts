import type { Client } from '@/data/types';

export const formatCity = (client: Pick<Client, 'city' | 'state'>): string =>
  [client.city, client.state].filter(Boolean).join(', ');
