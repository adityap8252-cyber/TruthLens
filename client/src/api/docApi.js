import { apiFetch } from './http';

export const docApi = {
  uploadPdf: (file) => {
    const formData = new FormData();
    formData.append('file', file);
    return apiFetch('/api/documents/upload', {
      method: 'POST',
      body: formData,
    });
  },
  listDocuments: () => apiFetch('/api/documents'),
  getDocument: (id) => apiFetch(`/api/documents/${id}`),
  deleteDocument: (id) =>
    apiFetch(`/api/documents/${id}`, {
      method: 'DELETE',
    }),
};
