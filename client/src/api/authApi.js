import apiClient from './client';

export const authApi = {
  login: (payload) => apiClient.post('/auth/login', payload).then((r) => r.data.data),
  register: (payload) => apiClient.post('/auth/register', payload).then((r) => r.data.data),
  logout: () => apiClient.post('/auth/logout').then((r) => r.data),
  getMe: () => apiClient.get('/auth/me').then((r) => r.data.data),
  updateMe: (payload) => apiClient.patch('/auth/me', payload).then((r) => r.data.data),
  uploadAvatar: (file) => {
    const formData = new FormData();
    formData.append('avatar', file);
    return apiClient
      .post('/auth/avatar', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then((r) => r.data.data);
  },
};
