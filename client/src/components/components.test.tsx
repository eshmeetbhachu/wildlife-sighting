import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import {
  jsonResponse,
  mockFetch,
  renderWithProviders,
  sightingFixture,
  unverifiedUser,
  verifiedUser,
} from '../test/utils';
import type { Species } from '../types';
import { IdentificationsPanel } from './community/IdentificationsPanel';
import { SpeciesPicker } from './sightings/SpeciesPicker';
import { VerifyEmailNotice } from './VerifyEmailNotice';

const kingfisher: Species = {
  id: 7,
  commonName: 'White-throated Kingfisher',
  scientificName: 'Halcyon smyrnensis',
  group: 'bird',
};
const pied: Species = {
  id: 8,
  commonName: 'Pied Kingfisher',
  scientificName: 'Ceryle rudis',
  group: 'bird',
};

describe('SpeciesPicker', () => {
  it('searches as you type and picks a result with the keyboard', async () => {
    const fetchMock = mockFetch({
      '/api/species': () => jsonResponse({ species: [kingfisher, pied] }),
    });
    const onChange = vi.fn();
    renderWithProviders(<SpeciesPicker value={null} onChange={onChange} />);

    await userEvent.type(screen.getByRole('combobox'), 'king');

    // the search waits for typing to pause, then asks for the whole word once
    await waitFor(() =>
      expect(fetchMock.mock.calls.some(([url]) => String(url).endsWith('q=king'))).toBe(true),
    );
    expect(await screen.findByText('Pied Kingfisher')).toBeInTheDocument();

    await userEvent.keyboard('{ArrowDown}{Enter}');
    expect(onChange).toHaveBeenLastCalledWith(pied);
  });

  it('shows the name when the species is set from outside, like a suggestion chip', () => {
    mockFetch({ '/api/species': () => jsonResponse({ species: [] }) });
    renderWithProviders(<SpeciesPicker value={kingfisher} onChange={vi.fn()} />);

    expect(screen.getByRole('combobox')).toHaveValue('White-throated Kingfisher');
  });
});

describe('IdentificationsPanel', () => {
  const noVotes = () =>
    mockFetch({ '/api/sightings/s1/identifications': () => jsonResponse({ identifications: [] }) });

  it('asks guests to log in', async () => {
    noVotes();
    renderWithProviders(<IdentificationsPanel sighting={sightingFixture} />);
    expect(await screen.findByRole('link', { name: 'Log in' })).toBeInTheDocument();
  });

  it('asks unverified users to confirm their email instead of showing vote buttons', async () => {
    noVotes();
    renderWithProviders(<IdentificationsPanel sighting={sightingFixture} />, {
      user: unverifiedUser,
    });

    expect(await screen.findByText(/confirm your email to help identify/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /suggest/i })).not.toBeInTheDocument();
  });

  it('lets verified users suggest a species for a "not sure" sighting', async () => {
    noVotes();
    renderWithProviders(<IdentificationsPanel sighting={sightingFixture} />, {
      user: verifiedUser,
    });

    expect(await screen.findByRole('button', { name: 'Suggest a species' })).toBeInTheDocument();
  });
});

describe('VerifyEmailNotice', () => {
  it('sends the link again', async () => {
    const fetchMock = mockFetch({
      '/api/auth/resend-verification': () => jsonResponse(null, 204),
    });
    renderWithProviders(<VerifyEmailNotice email="birder@example.com" />, {
      user: unverifiedUser,
    });

    await userEvent.click(screen.getByRole('button', { name: 'Send the link again' }));

    await waitFor(() => expect(screen.getByText('A new link is on its way.')).toBeInTheDocument());
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/auth/resend-verification',
      expect.objectContaining({ method: 'POST' }),
    );
  });
});
