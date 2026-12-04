import apiClient from './client';

export const workspaceApi = {
  list: () => apiClient.get('/workspaces').then((r) => r.data.data.workspaces),
  create: (payload) => apiClient.post('/workspaces', payload).then((r) => r.data.data.workspace),
  update: (id, payload) => apiClient.patch(`/workspaces/${id}`, payload).then((r) => r.data.data.workspace),
  remove: (id) => apiClient.delete(`/workspaces/${id}`).then((r) => r.data.data),
};
