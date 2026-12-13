import { api, unwrap } from '../lib/api.js';

export const monitorsApi = Object.freeze({
  list(params = {}) {
    return api.get('/monitors', { params }).then(unwrap);
  },

  summary() {
    return api.get('/monitors/summary').then(unwrap);
  },

  create(payload) {
    return api.post('/monitors', payload).then(unwrap);
  },

  detail(monitorId) {
    return api.get(`/monitors/${monitorId}`).then(unwrap);
  },

  update(monitorId, payload) {
    return api.patch(`/monitors/${monitorId}`, payload).then(unwrap);
  },

  remove(monitorId) {
    return api.delete(`/monitors/${monitorId}`).then(unwrap);
  },

  checkNow(monitorId) {
    return api.post(`/monitors/${monitorId}/check`).then(unwrap);
  },

  pause(monitorId) {
    return api.post(`/monitors/${monitorId}/pause`).then(unwrap);
  },

  resume(monitorId) {
    return api.post(`/monitors/${monitorId}/resume`).then(unwrap);
  },

  checks(monitorId, params = {}) {
    return api.get(`/monitors/${monitorId}/checks`, { params }).then(unwrap);
  },
});
