import { screen } from '@testing-library/react';

import MonitoringSetup from 'src/scenes/MonitoringSetup';
import strings from 'src/strings';
import { renderWithProviders } from 'src/test-utils';

describe('MonitoringSetup', () => {
  it('lets users read each explanation and navigate back without going past either end', async () => {
    const { user } = renderWithProviders(<MonitoringSetup />);
    const previous = screen.getByRole('button', { name: strings.PREVIOUS });
    const next = screen.getByRole('button', { name: strings.NEXT });

    expect(screen.getByRole('heading', { name: strings.YOUR_SITE_DIVIDED_UP })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: strings.EXAMPLE_MAP_STRATA_AND_SUBSTRATA })).toBeInTheDocument();
    expect(screen.getByText(strings.EXAMPLE_ONLY)).toBeInTheDocument();
    expect(screen.getByText(strings.EXAMPLE_PLOT_ASSIGNMENTS)).toBeInTheDocument();
    expect(screen.getByText(strings.SUBSTRATA, { selector: 'b' }).parentElement).toHaveTextContent(
      strings.formatString(strings.SUBSTRATA_SPLIT_STRATA, strings.SUBSTRATA) as string
    );
    expect(screen.getByText(strings.COLORED_AREAS, { exact: false })).toBeInTheDocument();
    expect(screen.getByText(strings.SPLIT_BY_DASHED_LINES, { exact: false })).toBeInTheDocument();
    expect(previous).toBeDisabled();

    await user.click(next);
    expect(screen.getByRole('heading', { name: strings.HOW_PLOTS_WORK })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: strings.EXAMPLE_MAP_HIGHLIGHTED_PLOTS })).toBeInTheDocument();
    expect(screen.getByText(strings.PLANTING_COMPLETE_LABEL).parentElement).toHaveTextContent(
      strings.formatString(strings.PLOTS_ASSIGNED_AFTER_PLANTING_COMPLETE, strings.PLANTING_COMPLETE_LABEL) as string
    );
    expect(screen.getByText(strings.SUBSTRATUM_A1)).toBeInTheDocument();
    expect(screen.getByText(strings.PLOTS_IN_A1)).toBeInTheDocument();
    expect(screen.queryByText(strings.SPLIT_BY_DASHED_LINES, { exact: false })).not.toBeInTheDocument();
    expect(previous).toBeEnabled();

    await user.click(next);
    expect(screen.getByRole('heading', { name: strings.SOME_PLOTS_STAY_SOME_MOVE })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: strings.EXAMPLE_MAP_PERMANENT_AND_ROTATING_PLOTS })).toBeInTheDocument();
    expect(screen.getByText(strings.PERMANENT_PLOTS_ABOUT_THREE_IN_FOUR).parentElement).toHaveTextContent(
      strings.formatString(strings.PERMANENT_PLOTS_EXPLANATION, strings.PERMANENT_PLOTS_ABOUT_THREE_IN_FOUR) as string
    );
    expect(screen.getByText(strings.ROTATING_PLOTS_ABOUT_ONE_IN_FOUR).parentElement).toHaveTextContent(
      strings.formatString(strings.ROTATING_PLOTS_EXPLANATION, strings.ROTATING_PLOTS_ABOUT_ONE_IN_FOUR) as string
    );
    expect(screen.getByText(strings.PERMANENT, { exact: true })).toBeInTheDocument();
    expect(screen.getByText(strings.ROTATING, { exact: true })).toBeInTheDocument();
    expect(screen.queryByText(strings.PLOTS_IN_A1)).not.toBeInTheDocument();
    expect(next).toBeDisabled();

    await user.click(previous);
    expect(screen.getByRole('heading', { name: strings.HOW_PLOTS_WORK })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: strings.EXAMPLE_MAP_HIGHLIGHTED_PLOTS })).toBeInTheDocument();
    expect(next).toBeEnabled();
  });

  it('links to the monitoring knowledge base', () => {
    renderWithProviders(<MonitoringSetup />);

    expect(screen.getByRole('link', { name: strings.LEARN_MORE_ABOUT_HOW_MONITORING_WORKS })).toHaveAttribute(
      'href',
      'https://knowledge.terraformation.com/hc/en-us/articles/19688029332756-Plant-Monitoring-Best-Practices-with-Terraware'
    );
  });
});
