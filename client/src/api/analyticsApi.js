import apiClient from './client';

export const analyticsApi = {
  getDashboard: (params = {}) =>
    apiClient.get('/analytics/dashboard', { params }).then((r) => r.data.data),
  getOverview: (params = {}) =>
    apiClient.get('/analytics/overview', { params }).then((r) => r.data.data),
  getActivities: (params = {}) =>
    apiClient.get('/analytics/activities', { params }).then((r) => r.data.data.activities),
};
