import React from 'react';

import { rs } from '@rstest/core';
import { screen } from '@testing-library/react';

import { useFeatureEnabled } from 'src/features';
import strings from 'src/strings';
import { mockGet, renderWithProviders } from 'src/test-utils';

import VirtualWalkthroughsTable from './VirtualWalkthroughsTable';

rs.mock('src/features', () => ({ useFeatureEnabled: rs.fn(() => false) }));

it.each([false, true])('places search after Current View with V2: %s', async (useV2) => {
  rs.mocked(useFeatureEnabled).mockReturnValue(useV2);
  mockGet('/api/v1/users/me/savedTableViews', { views: [] });
  const { user } = renderWithProviders(
    <VirtualWalkthroughsTable mediaFiles={[]} onAddToMap={rs.fn()} organizationId={1} />
  );

  const currentView = await screen.findByRole('combobox', { name: strings.CURRENT_VIEW });
  if (!screen.queryByPlaceholderText('Search')) {
    await user.click(screen.getByRole('button', { name: /show[/]hide search/i }));
  }
  const search = await screen.findByPlaceholderText('Search');
  expect(currentView.compareDocumentPosition(search)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
});
