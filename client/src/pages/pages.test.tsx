import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode } from 'react';
import { describe, expect, it } from 'vitest';
import { jsonResponse, mockFetch, renderWithProviders } from '../test/utils';
import { ForgotPasswordPage } from './ForgotPasswordPage';
import { ResetPasswordPage } from './ResetPasswordPage';
import { VerifyEmailPage } from './VerifyEmailPage';

describe('VerifyEmailPage', () => {
  it('uses the link exactly once, even in strict mode, and refreshes the user', async () => {
    const fetchMock = mockFetch({ '/api/auth/verify-email': () => jsonResponse(null, 204) });
    const { auth } = renderWithProviders(
      <StrictMode>
        <VerifyEmailPage />
      </StrictMode>,
      { route: '/verify-email?token=abc123abc123' },
    );

    expect(await screen.findByText('Email confirmed')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(JSON.parse(fetchMock.mock.calls[0]![1]!.body as string)).toEqual({
      token: 'abc123abc123',
    });
    expect(auth.refreshUser).toHaveBeenCalled();
  });

  it('explains when the link no longer works', async () => {
    mockFetch({
      '/api/auth/verify-email': () =>
        jsonResponse({ error: { code: 'INVALID_LINK', message: 'Expired' } }, 400),
    });
    renderWithProviders(<VerifyEmailPage />, { route: '/verify-email?token=used-token-123' });

    expect(await screen.findByText('This link didn’t work')).toBeInTheDocument();
  });
});

describe('ResetPasswordPage', () => {
  it('checks both passwords match before sending anything', async () => {
    const fetchMock = mockFetch({ '/api/auth/reset-password': () => jsonResponse(null, 204) });
    renderWithProviders(<ResetPasswordPage />, { route: '/reset-password?token=abc123abc123' });

    await userEvent.type(screen.getByLabelText('New password'), 'new-password-1');
    await userEvent.type(screen.getByLabelText('Repeat it'), 'new-password-2');
    await userEvent.click(screen.getByRole('button', { name: 'Save new password' }));

    expect(screen.getByText('The passwords don’t match')).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('sends the token with the new password', async () => {
    const fetchMock = mockFetch({ '/api/auth/reset-password': () => jsonResponse(null, 204) });
    renderWithProviders(<ResetPasswordPage />, { route: '/reset-password?token=abc123abc123' });

    await userEvent.type(screen.getByLabelText('New password'), 'new-password-1');
    await userEvent.type(screen.getByLabelText('Repeat it'), 'new-password-1');
    await userEvent.click(screen.getByRole('button', { name: 'Save new password' }));

    expect(await screen.findByText('Password changed')).toBeInTheDocument();
    expect(JSON.parse(fetchMock.mock.calls[0]![1]!.body as string)).toEqual({
      token: 'abc123abc123',
      password: 'new-password-1',
    });
  });
});

describe('ForgotPasswordPage', () => {
  it('gives the same answer for any email', async () => {
    mockFetch({ '/api/auth/forgot-password': () => jsonResponse(null, 204) });
    renderWithProviders(<ForgotPasswordPage />);

    await userEvent.type(screen.getByLabelText('Email'), 'someone@example.com');
    await userEvent.click(screen.getByRole('button', { name: 'Send reset link' }));

    await waitFor(() =>
      expect(screen.getByText(/a reset link is on its way/i)).toBeInTheDocument(),
    );
  });
});
