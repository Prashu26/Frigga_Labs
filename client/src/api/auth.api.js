import { api, unwrap } from '../lib/api.js';

export const authApi = Object.freeze({
  register(payload) {
    return api.post('/auth/register', payload).then(unwrap);
  },

  login(payload) {
    return api.post('/auth/login', payload).then(unwrap);
  },

  me() {
    return api.get('/auth/me').then(unwrap);
  },
});
