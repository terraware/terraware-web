import React from 'react';

import { screen } from '@testing-library/react';

import strings from 'src/strings';
import { renderWithProviders } from 'src/test-utils';
import { AdminActivityPayload } from 'src/types/Activity';

import ActivityStatusBadges from './ActivityStatusBadges';

const activity = (overrides: Partial<AdminActivityPayload> = {}): AdminActivityPayload => ({
  id: 11,
  type: 'Monitoring',
  date: '2025-01-15',
  description: 'Monitoring visit',
  isHighlight: false,
  media: [],
  createdBy: 1,
  createdTime: '2025-01-01T00:00:00Z',
  modifiedBy: 1,
  modifiedTime: '2025-01-01T00:00:00Z',
  status: 'Not Verified',
  ...overrides,
});

describe('ActivityStatusBadges', () => {
  it('distinguishes a project update from an activity that has never been verified', () => {
    const { rerender } = renderWithProviders(
      <ActivityStatusBadges activity={{ type: 'admin', payload: activity() }} />
    );
    expect(screen.getByText(strings.NOT_VERIFIED)).toBeInTheDocument();
    expect(screen.queryByText(strings.PROJECT_UPDATED)).not.toBeInTheDocument();

    rerender(
      <ActivityStatusBadges activity={{ type: 'admin', payload: activity({ verifiedTime: '2025-01-02T00:00:00Z' }) }} />
    );
    expect(screen.getByText(strings.PROJECT_UPDATED)).toBeInTheDocument();
    expect(screen.queryByText(strings.NOT_VERIFIED)).not.toBeInTheDocument();
  });

  it('marks published activities with changes made after publication', () => {
    const { rerender } = renderWithProviders(
      <ActivityStatusBadges
        activity={{
          type: 'admin',
          payload: activity({
            status: 'Verified',
            publishedTime: '2025-01-02T00:00:00Z',
            modifiedTime: '2025-01-03T00:00:00Z',
          }),
        }}
      />
    );
    expect(screen.getByText(strings.PUBLISHED)).toBeInTheDocument();
    expect(screen.getByText(strings.VERIFIED)).toBeInTheDocument();
    expect(screen.getByText(strings.UNPUBLISHED_CHANGES)).toBeInTheDocument();

    rerender(
      <ActivityStatusBadges
        activity={{
          type: 'admin',
          payload: activity({
            status: 'Verified',
            publishedTime: '2025-01-02T00:00:00Z',
            modifiedTime: '2025-01-02T00:00:00Z',
          }),
        }}
      />
    );
    expect(screen.getByText(strings.PUBLISHED)).toBeInTheDocument();
    expect(screen.queryByText(strings.UNPUBLISHED_CHANGES)).not.toBeInTheDocument();
  });
});
