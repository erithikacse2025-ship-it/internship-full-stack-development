import apiClient from './client';

export const projectApi = {
  list: (params = {}) => apiClient.get('/projects', { params }).then((r) => r.data.data.projects),
  getById: (id) => apiClient.get(`/projects/${id}`).then((r) => r.data.data.project),
  create: (payload) => apiClient.post('/projects', payload).then((r) => r.data.data.project),
  update: (id, payload) => apiClient.patch(`/projects/${id}`, payload).then((r) => r.data.data.project),
  remove: (id) => apiClient.delete(`/projects/${id}`).then((r) => r.data.data),
};
