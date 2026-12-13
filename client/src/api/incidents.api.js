import { api, unwrap } from '../lib/api.js';

export const incidentsApi = Object.freeze({
  list(params = {}) {
    return api.get('/incidents', { params }).then(unwrap);
  },

  detail(incidentId) {
    return api.get(`/incidents/${incidentId}`).then(unwrap);
  },

  resolve(incidentId) {
    return api.post(`/incidents/${incidentId}/resolve`).then(unwrap);
  },
});
