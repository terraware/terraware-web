import React from 'react';

import { getStrings } from '@terraware/web-components';
import { screen } from '@testing-library/react';

import AchievementsBox from 'src/components/AcceleratorReports/AchievementsBox';
import strings from 'src/strings';
import { buildAcceleratorReport, mockGet, renderWithProviders } from 'src/test-utils';

const { BOLD, BULLETED_LIST } = getStrings();

const renderBox = ({ achievements, richText = true }: { achievements: string[]; richText?: boolean }) => {
  mockGet('/api/v1/users/me');
  mockGet('/api/v1/users/me/preferences', { preferences: { reportRichText: richText } });

  return renderWithProviders(
    <AchievementsBox canEdit editing projectId={7} report={buildAcceleratorReport({ achievements })} />
  );
};

describe('AchievementsBox', () => {
  it('gathers the achievements of an older report into one bulleted list', async () => {
    renderBox({ achievements: ['Nursery opened', '410 ha restored'] });

    const items = await screen.findAllByRole('listitem');
    expect(items.map((item) => item.textContent)).toEqual(['Nursery opened', '410 ha restored']);
  });

  it('leaves an achievement already written as one block exactly as it is', async () => {
    renderBox({ achievements: ['Nursery opened in March, two months early.'] });

    // the field is a text area until the flag has been read, so wait for the editor to take over
    await screen.findByRole('button', { name: BOLD });

    expect(screen.getByText('Nursery opened in March, two months early.')).toBeVisible();
    expect(screen.queryByRole('listitem')).not.toBeInTheDocument();
  });

  it('offers one field with formatting rather than a row for each achievement', async () => {
    renderBox({ achievements: ['Nursery opened', '410 ha restored'] });

    expect(await screen.findByRole('button', { name: BULLETED_LIST })).toBeVisible();
    expect(screen.queryByRole('button', { name: strings.EDITABLE_TABLE_ADD_ROW })).not.toBeInTheDocument();
  });

  it('keeps a row for each achievement until rich text is opted into', async () => {
    renderBox({ achievements: ['Nursery opened', '410 ha restored'], richText: false });

    expect(await screen.findByRole('button', { name: strings.EDITABLE_TABLE_ADD_ROW })).toBeVisible();
    expect(screen.getByDisplayValue('Nursery opened')).toBeVisible();
    expect(screen.getByDisplayValue('410 ha restored')).toBeVisible();
  });
});
