import React from 'react';

import { getStrings } from '@terraware/web-components';
import { screen } from '@testing-library/react';

import ReportTextField from 'src/components/AcceleratorReports/ReportTextField';
import { mockGet, renderWithProviders } from 'src/test-utils';

const { BOLD } = getStrings();

const renderField = ({ editing = true, richText = false } = {}) => {
  mockGet('/api/v1/users/me');
  mockGet('/api/v1/users/me/preferences', { preferences: { reportRichText: richText } });

  return renderWithProviders(
    <ReportTextField editing={editing} id='highlights' onChange={() => undefined} value='**Planted** 410 ha' />
  );
};

describe('ReportTextField', () => {
  it('offers formatting controls once rich text is opted into', async () => {
    renderField({ richText: true });

    expect(await screen.findByRole('button', { name: BOLD })).toBeVisible();
    expect(screen.queryByDisplayValue('**Planted** 410 ha')).not.toBeInTheDocument();
  });

  it('is the text area it was until then, Markdown and all', async () => {
    renderField();

    expect(await screen.findByDisplayValue('**Planted** 410 ha')).toBeVisible();
    expect(screen.queryByRole('button', { name: BOLD })).not.toBeInTheDocument();
  });

  it('reads as formatted text rather than an editor when the field is only being read', async () => {
    const { container } = renderField({ editing: false, richText: true });

    expect(await screen.findByText('Planted', { exact: false })).toBeVisible();
    expect(container.querySelector('[contenteditable]')).toBeNull();
  });
});
