import { useState } from 'react';
import {
  Activity,
  Eye,
  EyeOff,
  Play,
  ShieldCheck,
  Sparkles,
  TriangleAlert,
} from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { hasDemoCredentials, env } from '../config/env.js';
import { useAuth } from '../context/AuthContext.jsx';
import { getFieldErrors } from '../lib/errors.js';
import { safeRedirect } from '../lib/navigation.js';
import Button from '../components/ui/Button.jsx';
import ErrorAlert from '../components/ui/ErrorAlert.jsx';
import Input from '../components/ui/Input.jsx';
import Logo from '../components/layout/Logo.jsx';

const FEATURES = [
  {
    icon: Activity,
    title: 'Continuous endpoint probes',
    description: 'Scheduled HTTP checks track uptime, latency, and HTTP status.',
  },
  {
    icon: TriangleAlert,
    title: 'Incident awareness',
    description: 'Consecutive failures open incidents and recovery resolves them automatically.',
  },
  {
    icon: ShieldCheck,
    title: 'Safe by default',
    description: 'Probes are protected by DNS-aware SSRF validation and strict timeouts.',
  },
];

const EMPTY_FORM = { name: '', email: '', password: '' };

export default function AuthPage() {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = safeRedirect(location.state?.from);

  const [mode, setMode] = useState('login');
  const [form, setForm] = useState(EMPTY_FORM);
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);

  const isRegister = mode === 'register';

  const update = (field) => (event) => {
    setForm((previous) => ({ ...previous, [field]: event.target.value }));
    setFieldErrors((previous) => {
      if (!previous[field]) {
        return previous;
      }

      const next = { ...previous };
      delete next[field];
      return next;
    });
  };

  const switchMode = (nextMode) => {
    if (nextMode === mode) {
      return;
    }

    setMode(nextMode);
    setError(null);
    setFieldErrors({});
    setForm((previous) => ({ ...previous, password: '' }));
  };

  const finishLogin = (user) => {
    navigate(redirectTo, { replace: true, state: { user } });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    setFieldErrors({});

    try {
      if (isRegister) {
        const user = await register({
          name: form.name.trim(),
          email: form.email.trim(),
          password: form.password,
        });
        finishLogin(user);
      } else {
        const user = await login({
          email: form.email.trim(),
          password: form.password,
        });
        finishLogin(user);
      }
    } catch (requestError) {
      setError(requestError);
      setFieldErrors(getFieldErrors(requestError));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = async () => {
    if (!hasDemoCredentials) {
      return;
    }

    setDemoLoading(true);
    setError(null);
    setFieldErrors({});

    try {
      const user = await login({
        email: env.demo.email,
        password: env.demo.password,
      });
      finishLogin(user);
    } catch (requestError) {
      setError(requestError);
      setFieldErrors(getFieldErrors(requestError));
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 lg:grid lg:grid-cols-[1.05fr_1fr]">
      <section className="relative hidden overflow-hidden bg-slate-950 px-10 py-12 lg:flex lg:flex-col xl:px-16">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-24 top-10 h-80 w-80 rounded-full bg-emerald-500/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 right-0 h-96 w-96 rounded-full bg-sky-500/10 blur-3xl"
        />

        <div className="relative">
          <Logo />
        </div>

        <div className="relative mt-auto max-w-xl py-16">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-300">
            Endpoint uptime monitoring
          </p>
          <h1 className="mt-4 text-4xl font-semibold leading-tight tracking-tight text-white xl:text-5xl">
            Know the moment your endpoints stop breathing.
          </h1>
          <p className="mt-5 text-base leading-7 text-slate-400">
            PulseWatch probes your APIs on a schedule, surfaces latency trends, and tracks incidents
            from the first failure through recovery.
          </p>

          <ul className="mt-10 space-y-5">
            {FEATURES.map((feature) => {
              const Icon = feature.icon;

              return (
                <li key={feature.title} className="flex gap-4">
                  <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/5 text-emerald-300 ring-1 ring-white/10">
                    <Icon aria-hidden="true" className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-white">{feature.title}</p>
                    <p className="mt-1 text-sm leading-6 text-slate-400">{feature.description}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        <p className="relative text-xs text-slate-600">
          PulseWatch v1.0 · Built for reliable API operations
        </p>
      </section>

      <section className="flex min-h-screen items-center justify-center px-4 py-10 sm:px-8 lg:min-h-0">
        <div className="w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <Logo variant="light" />
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xl shadow-slate-200/60 sm:p-8">
            <div className="flex rounded-xl bg-slate-100 p-1">
              {[
                { value: 'login', label: 'Sign in' },
                { value: 'register', label: 'Create account' },
              ].map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => switchMode(option.value)}
                  aria-pressed={mode === option.value}
                  className={`flex-1 rounded-lg px-3 py-2 text-sm font-semibold transition ${
                    mode === option.value
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>

            <div className="mt-6">
              <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
                {isRegister ? 'Create your account' : 'Welcome back'}
              </h2>
              <p className="mt-1.5 text-sm text-slate-500">
                {isRegister
                  ? 'Start monitoring your first endpoint in under a minute.'
                  : 'Sign in to see live monitor status and incidents.'}
              </p>
            </div>

            {error ? (
              <ErrorAlert
                className="mt-5"
                error={error}
                title={isRegister ? 'Could not create account' : 'Could not sign in'}
                onDismiss={() => setError(null)}
              />
            ) : null}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
              {isRegister ? (
                <Input
                  label="Name"
                  autoComplete="name"
                  value={form.name}
                  onChange={update('name')}
                  error={fieldErrors.name}
                  placeholder="Ada Lovelace"
                  required
                  minLength={2}
                  maxLength={80}
                />
              ) : null}

              <Input
                label="Email"
                type="email"
                autoComplete="email"
                value={form.email}
                onChange={update('email')}
                error={fieldErrors.email}
                placeholder="you@example.com"
                required
                maxLength={254}
              />

              <Input
                label="Password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={isRegister ? 'new-password' : 'current-password'}
                value={form.password}
                onChange={update('password')}
                error={fieldErrors.password}
                placeholder={isRegister ? 'At least 8 characters' : 'Your password'}
                required
                minLength={isRegister ? 8 : 1}
                maxLength={72}
                hint={isRegister ? 'Use at least 8 characters and up to 72 bytes.' : undefined}
                trailing={
                  <button
                    type="button"
                    onClick={() => setShowPassword((visible) => !visible)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                  >
                    {showPassword ? (
                      <EyeOff aria-hidden="true" className="h-4 w-4" />
                    ) : (
                      <Eye aria-hidden="true" className="h-4 w-4" />
                    )}
                  </button>
                }
              />

              <Button type="submit" className="w-full" size="lg" loading={submitting}>
                {isRegister ? 'Create account' : 'Sign in'}
              </Button>
            </form>

            {hasDemoCredentials ? (
              <>
                <div className="my-5 flex items-center gap-3">
                  <span className="h-px flex-1 bg-slate-200" />
                  <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400">
                    or
                  </span>
                  <span className="h-px flex-1 bg-slate-200" />
                </div>

                <Button
                  variant="secondary"
                  size="lg"
                  className="w-full"
                  icon={Play}
                  loading={demoLoading}
                  disabled={submitting}
                  onClick={handleDemoLogin}
                >
                  Explore with demo account
                </Button>
                <p className="mt-2 flex items-center justify-center gap-1.5 text-center text-[11px] text-slate-400">
                  <Sparkles aria-hidden="true" className="h-3.5 w-3.5" />
                  Seeds four localhost mock endpoints with live status.
                </p>
              </>
            ) : null}
          </div>

          <p className="mt-6 text-center text-xs text-slate-400">
            Authentication is secured with bcrypt password hashing and signed JWT sessions.
          </p>
        </div>
      </section>
    </div>
  );
}
