import apiClient from './client';

export const userApi = {
  list: (params = {}) => apiClient.get('/users', { params }).then((r) => r.data.data.users),
  getById: (id) => apiClient.get(`/users/${id}`).then((r) => r.data.data),
  create: (payload) => apiClient.post('/users', payload).then((r) => r.data.data.user),
  update: (id, payload) => apiClient.patch(`/users/${id}`, payload).then((r) => r.data.data.user),
};
