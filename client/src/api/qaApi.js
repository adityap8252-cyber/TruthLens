import { apiFetch } from './http';

export const qaApi = {
  askQuestion: ({ question, documentIds }) =>
    apiFetch('/api/qa/ask', {
      method: 'POST',
      body: JSON.stringify({ question, documentIds }),
    }),
  getHistory: () => apiFetch('/api/qa/history'),
};
