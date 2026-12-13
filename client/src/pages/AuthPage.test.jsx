import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { authApi } from '../api/auth.api.js';
import { AuthProvider } from '../context/AuthContext.jsx';
import { ApiError } from '../lib/errors.js';
import { tokenStorage } from '../lib/tokenStorage.js';
import AuthPage from './AuthPage.jsx';

vi.mock('../api/auth.api.js', () => ({
  authApi: {
    login: vi.fn(),
    register: vi.fn(),
    me: vi.fn(),
  },
}));

function renderAuthPage() {
  render(
    <MemoryRouter initialEntries={['/login']}>
      <AuthProvider>
        <AuthPage />
      </AuthProvider>
    </MemoryRouter>,
  );

  return {
    form: () => document.querySelector('form'),
  };
}

function fillCredentials(email = 'demo@pulswatch.app', password = 'Demo1234!') {
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: email } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: password } });
}

async function submitLogin() {
  const form = document.querySelector('form');

  await userEvent.click(within(form).getByRole('button', { name: 'Sign in' }));
}

afterEach(() => {
  window.localStorage.clear();
  vi.clearAllMocks();
});

describe('AuthPage', () => {
  it('stores the session token and calls the login endpoint with normalized values', async () => {
    authApi.login.mockResolvedValue({
      token: 'signed-test-token',
      user: {
        _id: '507f1f77bcf86cd799439011',
        name: 'Demo User',
        email: 'demo@pulswatch.app',
      },
    });

    renderAuthPage();
    fillCredentials('  demo@pulswatch.app  ', 'Demo1234!');
    await submitLogin();

    await waitFor(() =>
      expect(authApi.login).toHaveBeenCalledWith({
        email: 'demo@pulswatch.app',
        password: 'Demo1234!',
      }),
    );

    expect(tokenStorage.get()).toBe('signed-test-token');
  });

  it('surfaces invalid credentials without storing a token', async () => {
    authApi.login.mockRejectedValue(
      new ApiError({
        status: 401,
        code: 'INVALID_CREDENTIALS',
        message: 'Email or password is incorrect.',
      }),
    );

    renderAuthPage();
    fillCredentials('demo@pulswatch.app', 'wrong-password');
    await submitLogin();

    expect(await screen.findByText('Could not sign in')).toBeInTheDocument();
    expect(screen.getByText('INVALID_CREDENTIALS')).toBeInTheDocument();
    expect(screen.getByText('Email or password is incorrect.')).toBeInTheDocument();
    expect(tokenStorage.get()).toBeNull();
  });
});
