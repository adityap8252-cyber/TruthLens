import { apiFetch } from './http';

export const authApi = {
  register: (payload) =>
    apiFetch('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  login: (payload) =>
    apiFetch('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  logout: () =>
    apiFetch('/api/auth/logout', {
      method: 'POST',
    }),
  getMe: () => apiFetch('/api/auth/me'),
  getHealth: () => apiFetch('/api/health'),
};
