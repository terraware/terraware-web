import React from 'react';

import { rs } from '@rstest/core';
import { screen } from '@testing-library/react';

import EditableReportBox from 'src/components/AcceleratorReports/EditableReportBox';
import { renderWithProviders } from 'src/test-utils';

const { featureEnabled } = rs.hoisted(() => ({ featureEnabled: rs.fn<(name: string) => boolean>(() => false) }));
rs.mock('src/features', () => ({ useFeatureEnabled: featureEnabled }));

const SECTION_NAME = 'Highlights';
const TOOLTIP_TITLE = 'What the project wants funders to notice this quarter.';

const enableUsabilityImprovements = () =>
  featureEnabled.mockImplementation((name: string) => name === 'Reporting Usability Improvements');

const renderBox = (props: { printMode?: boolean } = {}) =>
  renderWithProviders(
    <EditableReportBox
      canEdit
      name={SECTION_NAME}
      tooltipTitle={TOOLTIP_TITLE}
      onCancel={() => undefined}
      onEdit={() => undefined}
      onSave={() => undefined}
      {...props}
    >
      <div>Section contents</div>
    </EditableReportBox>
  );

beforeEach(() => {
  featureEnabled.mockImplementation(() => false);
});

describe('EditableReportBox', () => {
  it('leaves the section explanation out until the reporting usability improvements are opted into', () => {
    renderBox();

    expect(screen.getByText(SECTION_NAME)).toBeVisible();
    expect(screen.queryByLabelText(TOOLTIP_TITLE)).not.toBeInTheDocument();
  });

  it('explains the section on request once the reporting usability improvements are opted into', async () => {
    enableUsabilityImprovements();

    const { user } = renderBox();

    await user.hover(screen.getByLabelText(TOOLTIP_TITLE));

    expect(await screen.findByRole('tooltip')).toHaveTextContent(TOOLTIP_TITLE);
  });

  it('leaves the section explanation out of a printed report', () => {
    enableUsabilityImprovements();

    renderBox({ printMode: true });

    expect(screen.getByText(SECTION_NAME)).toBeVisible();
    expect(screen.queryByLabelText(TOOLTIP_TITLE)).not.toBeInTheDocument();
  });
});
