const clean = (value) => (typeof value === 'string' ? value.trim() : '');

const rawApiBaseUrl = clean(import.meta.env.VITE_API_BASE_URL) || '/api';

export const env = Object.freeze({
  apiBaseUrl: rawApiBaseUrl.replace(/\/+$/, '') || '/api',
  demo: Object.freeze({
    name: clean(import.meta.env.VITE_DEMO_NAME) || 'Demo User',
    email: clean(import.meta.env.VITE_DEMO_EMAIL),
    password: clean(import.meta.env.VITE_DEMO_PASSWORD),
  }),
});

export const hasDemoCredentials = Boolean(env.demo.email && env.demo.password);
