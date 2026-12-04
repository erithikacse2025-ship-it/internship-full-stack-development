import apiClient from './client';

export const taskApi = {
  list: (params = {}) => apiClient.get('/tasks', { params }).then((r) => r.data.data.tasks),
  getById: (id) => apiClient.get(`/tasks/${id}`).then((r) => r.data.data.task),
  create: (payload) => apiClient.post('/tasks', payload).then((r) => r.data.data.task),
  update: (id, payload) => apiClient.patch(`/tasks/${id}`, payload).then((r) => r.data.data.task),
  updateStatus: (id, payload) =>
    apiClient.patch(`/tasks/${id}/status`, payload).then((r) => r.data.data.task),
  remove: (id) => apiClient.delete(`/tasks/${id}`).then((r) => r.data.data),
  addComment: (id, content) =>
    apiClient.post(`/tasks/${id}/comments`, { content }).then((r) => r.data.data.comment),
};
