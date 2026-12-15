import React, { useState } from 'react';

import { rs } from '@rstest/core';
import { screen } from '@testing-library/react';

import { ProjectHealthBarContent } from 'src/components/AcceleratorReports/ProjectHealthBar';
import { ReportExportContext } from 'src/components/AcceleratorReports/ReportExportCheckbox';
import { ReportExportSection, reportExportIndicatorKey } from 'src/components/AcceleratorReports/reportExportSelection';
import { ProgressIndicator } from 'src/components/AcceleratorReports/utils';
import strings from 'src/strings';
import { renderWithProviders } from 'src/test-utils';

const indicators: ProgressIndicator[] = [
  { classId: 'Not Cumulative', id: 1, name: 'First', type: 'common', status: 'On-Track' },
  { classId: 'Not Cumulative', id: 2, name: 'Second', type: 'project', status: 'At Risk' },
  { classId: 'Not Cumulative', id: 3, name: 'Third', type: 'project' },
];

const ExportPreview = () => {
  const [indicatorKeys, setIndicatorKeys] = useState(() => new Set(indicators.map(reportExportIndicatorKey)));
  const [sections, setSections] = useState<Set<ReportExportSection>>(() => new Set(['progress', 'projectHealth']));

  return (
    <ReportExportContext.Provider
      value={{
        availableSections: new Set(['progress', 'projectHealth']),
        selection: { indicatorKeys, sections },
        progressIsPartial: false,
        onIndicatorChange: rs.fn(),
        onSectionChange: rs.fn(),
      }}
    >
      {indicators.map((indicator) => {
        const key = reportExportIndicatorKey(indicator);
        return (
          <button
            key={key}
            onClick={() =>
              setIndicatorKeys((previous) => {
                const next = new Set(previous);
                if (next.has(key)) {
                  next.delete(key);
                } else {
                  next.add(key);
                }
                return next;
              })
            }
          >
            {indicator.name}
          </button>
        );
      })}
      <button onClick={() => setSections(new Set(['projectHealth']))}>Deselect progress</button>
      <ProjectHealthBarContent indicators={indicators} />
    </ReportExportContext.Provider>
  );
};

describe('ProjectHealthBarContent', () => {
  it('updates the preview when indicators are deselected and reselected, including when none are selected', async () => {
    const { user } = renderWithProviders(<ExportPreview />);

    expect(screen.getByText(`1 ${strings.ON_TRACK}`)).toBeVisible();
    expect(screen.getByText(`1 ${strings.AT_RISK}`)).toBeVisible();
    expect(screen.getByText(`1 ${strings.NO_STATUS}`)).toBeVisible();

    await user.click(screen.getByRole('button', { name: 'Second' }));
    expect(screen.getByText(`0 ${strings.AT_RISK}`)).toBeVisible();
    expect(screen.getByText(`1 ${strings.ON_TRACK}`)).toBeVisible();

    await user.click(screen.getByRole('button', { name: 'First' }));
    await user.click(screen.getByRole('button', { name: 'Third' }));
    expect(screen.getByText(`0 ${strings.ON_TRACK}`)).toBeVisible();
    expect(screen.getByText(`0 ${strings.NO_STATUS}`)).toBeVisible();
    expect(screen.getByText(strings.PROJECT_HEALTH)).toBeVisible();

    await user.click(screen.getByRole('button', { name: 'Second' }));
    expect(screen.getByText(`1 ${strings.AT_RISK}`)).toBeVisible();

    await user.click(screen.getByRole('button', { name: 'Deselect progress' }));
    expect(screen.getByText(`0 ${strings.AT_RISK}`)).toBeVisible();
  });

  it('shows all indicators outside export selection', () => {
    renderWithProviders(<ProjectHealthBarContent indicators={indicators} />);

    expect(screen.getByText(`1 ${strings.ON_TRACK}`)).toBeVisible();
    expect(screen.getByText(`1 ${strings.AT_RISK}`)).toBeVisible();
    expect(screen.getByText(`1 ${strings.NO_STATUS}`)).toBeVisible();
  });
});
