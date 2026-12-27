import { apiClient } from './client';

export const systemApi = {
  health: () => apiClient.get('/health', { _skipAuthRefresh: true }).then((r) => r.data),
  ready: () => apiClient.get('/health/ready', { _skipAuthRefresh: true }).then((r) => r.data),
};

export const authApi = {
  register: (payload) =>
    apiClient.post('/auth/register', payload, { _skipAuthRefresh: true }).then((r) => r.data),
  login: (payload) =>
    apiClient.post('/auth/login', payload, { _skipAuthRefresh: true }).then((r) => r.data),
  refresh: () =>
    apiClient.post('/auth/refresh', undefined, { _skipAuthRefresh: true }).then((r) => r.data),
  logout: () =>
    apiClient.post('/auth/logout', undefined, { _skipAuthRefresh: true }).then((r) => r.data),
  me: () => apiClient.get('/auth/me').then((r) => r.data),
  updateMe: (payload) => apiClient.patch('/auth/me', payload).then((r) => r.data),
  deleteMe: (password) =>
    apiClient.delete('/auth/me', { data: { password } }).then((r) => r.data),
};

export const resumesApi = {
  list: () => apiClient.get('/resumes').then((r) => r.data),
  get: (id) => apiClient.get(`/resumes/${id}`).then((r) => r.data),
  preview: (id) => apiClient.get(`/resumes/${id}/preview`).then((r) => r.data),
  upload: (file) => {
    const form = new FormData();
    form.append('file', file);
    return apiClient
      .post('/resumes/upload', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then((r) => r.data);
  },
  downloadBlob: (id) =>
    apiClient.get(`/resumes/${id}/file`, { responseType: 'blob' }).then((r) => r.data),
  reprocess: (id) => apiClient.post(`/resumes/${id}/reprocess`).then((r) => r.data),
  extractNlp: (id) => apiClient.post(`/resumes/${id}/extract`).then((r) => r.data),
  correctExtraction: (id, payload) =>
    apiClient.patch(`/resumes/${id}/extraction`, payload).then((r) => r.data),
  remove: (id) => apiClient.delete(`/resumes/${id}`).then((r) => r.data),
};

export const jobsApi = {
  list: (includeSamples = true) =>
    apiClient.get('/job-descriptions', { params: { include_samples: includeSamples } }).then((r) => r.data),
  get: (id) => apiClient.get(`/job-descriptions/${id}`).then((r) => r.data),
  parse: (payload) => apiClient.post('/job-descriptions/parse', payload).then((r) => r.data),
  create: (payload) => apiClient.post('/job-descriptions', payload).then((r) => r.data),
  update: (id, payload) => apiClient.patch(`/job-descriptions/${id}`, payload).then((r) => r.data),
  remove: (id) => apiClient.delete(`/job-descriptions/${id}`).then((r) => r.data),
};

export const analysisApi = {
  list: () => apiClient.get('/analysis-results').then((r) => r.data),
  get: (id) => apiClient.get(`/analysis-results/${id}`).then((r) => r.data),
  run: (payload) => apiClient.post('/analysis-results', payload).then((r) => r.data),
  roadmap: (id) => apiClient.get(`/analysis-results/${id}/roadmap`).then((r) => r.data),
  exportReport: (id, format = 'md') =>
    apiClient
      .get(`/analysis-results/${id}/export`, { params: { format }, responseType: 'blob' })
      .then((r) => r.data),
  remove: (id) => apiClient.delete(`/analysis-results/${id}`).then((r) => r.data),
};

export const recommendationsApi = {
  list: (analysisResultId) =>
    apiClient
      .get('/recommendations', {
        params: analysisResultId ? { analysis_result_id: analysisResultId } : undefined,
      })
      .then((r) => r.data),
};

export const skillsApi = {
  list: (q = '', category = '') =>
    apiClient.get('/skills', { params: { q, category } }).then((r) => r.data),
};
