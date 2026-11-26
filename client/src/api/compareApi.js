import { apiFetch } from './http';

export const compareApi = {
  compareDocs: ({ docIdA, docIdB, focus }) =>
    apiFetch('/api/compare', {
      method: 'POST',
      body: JSON.stringify({ docIdA, docIdB, focus }),
    }),
  getHistory: () => apiFetch('/api/compare/history'),
};
