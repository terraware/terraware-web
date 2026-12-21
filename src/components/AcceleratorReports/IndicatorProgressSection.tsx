import { type JSX, useMemo } from 'react';

import { Box, Typography, useTheme } from '@mui/material';
import { Icon } from '@terraware/web-components';

import IndicatorProgressRow from 'src/components/AcceleratorReports/IndicatorProgressRow';
import ReportExportCheckbox, {
  reportExportUncheckedContentSx,
} from 'src/components/AcceleratorReports/ReportExportCheckbox';
import { ProgressIndicator, getProgressIndicators } from 'src/components/AcceleratorReports/utils';
import useOneAcceleratorReport from 'src/hooks/useOneAcceleratorReport';
import useReportTargetPlanning from 'src/hooks/useReportTargetPlanning';
import { useLocalization } from 'src/providers';
import { ReportTargetPlanningMethod } from 'src/queries/generated/acceleratorReports';

export type IndicatorProgressSectionContentProps = {
  allowAutoCalculatedOverrides?: boolean;
  editing?: boolean;
  funderReportView?: boolean;
  indicators: ProgressIndicator[];
  onChangeIndicator?: (indicator: ProgressIndicator, id: string, value: unknown) => void;
  printMode?: boolean;
  quarter?: 'Q1' | 'Q2' | 'Q3' | 'Q4';
  isConsoleView?: boolean;
  showLifetimeProgress?: boolean;
  year?: number;
};

export const IndicatorProgressSectionContent = ({
  allowAutoCalculatedOverrides,
  editing,
  funderReportView,
  indicators,
  onChangeIndicator,
  printMode,
  quarter,
  isConsoleView,
  showLifetimeProgress,
  year,
}: IndicatorProgressSectionContentProps): JSX.Element | null => {
  const theme = useTheme();
  const { strings } = useLocalization();

  if (indicators.length === 0) {
    return null;
  }

  return (
    <Box
      sx={{
        marginBottom: theme.spacing(3),
        padding: theme.spacing(2),
      }}
    >
      <Box
        sx={[
          {
            alignItems: 'center',
            display: 'flex',
            justifyContent: 'space-between',
            marginBottom: theme.spacing(2),
          },
          ...(Array.isArray(reportExportUncheckedContentSx)
            ? reportExportUncheckedContentSx
            : [reportExportUncheckedContentSx]),
        ]}
      >
        <ReportExportCheckbox section='progress'>
          <Typography
            component='span'
            sx={{
              fontSize: '20px',
              fontWeight: 600,
            }}
          >
            {strings.PROGRESS}
          </Typography>
        </ReportExportCheckbox>

        {isConsoleView && (
          <Box
            sx={{
              alignItems: 'center',
              columnGap: theme.spacing(2),
              display: 'flex',
            }}
          >
            {(
              [
                {
                  icon: 'iconEye',
                  iconColor: theme.palette.TwClrIcnBrand,
                  label: strings.SHARED_WITH_FUNDER,
                  labelColor: theme.palette.TwClrTxtBrand,
                },
                {
                  icon: 'lock',
                  iconColor: theme.palette.TwClrIcnSecondary,
                  label: strings.INTERNAL_ONLY,
                  labelColor: theme.palette.TwClrTxtSecondary,
                },
              ] as const
            ).map((entry) => (
              <Box
                key={entry.label}
                sx={{
                  alignItems: 'center',
                  columnGap: theme.spacing(0.5),
                  display: 'flex',
                }}
              >
                <Icon fillColor={entry.iconColor} name={entry.icon} size='small' />

                <Typography
                  color={entry.labelColor}
                  sx={{
                    fontSize: '14px',
                  }}
                >
                  {entry.label}
                </Typography>
              </Box>
            ))}
          </Box>
        )}
      </Box>

      {indicators.map((indicator, index) => (
        <IndicatorProgressRow
          allowAutoCalculatedOverrides={allowAutoCalculatedOverrides}
          editing={editing}
          funderReportView={funderReportView}
          indicator={indicator}
          key={`${indicator.refId}-${index}`}
          onChange={(id, value) => onChangeIndicator?.(indicator, id, value)}
          printMode={printMode}
          quarter={quarter}
          isConsoleView={isConsoleView}
          showLifetimeProgress={showLifetimeProgress}
          year={year}
        />
      ))}
    </Box>
  );
};

export const ProjectIndicatorProgressSection = ({
  projectId,
  publishedMethod,
  ...props
}: Omit<IndicatorProgressSectionContentProps, 'showLifetimeProgress'> & {
  projectId?: number;
  publishedMethod?: ReportTargetPlanningMethod;
}): JSX.Element => {
  const { method } = useReportTargetPlanning(props.indicators.length ? projectId : undefined, publishedMethod);

  return <IndicatorProgressSectionContent {...props} showLifetimeProgress={method === 'End Date'} />;
};

type IndicatorProgressSectionProps = {
  isConsoleView?: boolean;
  reportId?: number;
};

const IndicatorProgressSection = ({ isConsoleView, reportId }: IndicatorProgressSectionProps): JSX.Element | null => {
  const { report } = useOneAcceleratorReport(reportId);

  const indicators = useMemo<ProgressIndicator[]>(() => getProgressIndicators(report), [report]);

  const year = report?.startDate ? Number(report.startDate.split('-')[0]) : undefined;

  return (
    <ProjectIndicatorProgressSection
      indicators={indicators}
      isConsoleView={isConsoleView}
      projectId={report?.projectId}
      quarter={report?.quarter}
      year={year}
    />
  );
};

export default IndicatorProgressSection;
