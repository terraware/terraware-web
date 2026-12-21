import { type JSX, useContext, useMemo } from 'react';

import { Box, Typography, useTheme } from '@mui/material';

import useOneAcceleratorReport from 'src/hooks/useOneAcceleratorReport';
import { useLocalization } from 'src/providers';
import { ReportIndicatorStatus } from 'src/types/AcceleratorReport';

import ReportExportCheckbox, { ReportExportContext, reportExportUncheckedContentSx } from './ReportExportCheckbox';
import { getExportProgressIndicators } from './reportExportSelection';
import { ProgressIndicator, getProgressIndicators } from './utils';

export type ProjectHealthBarContentProps = {
  indicators: ProgressIndicator[];
};

export const ProjectHealthBarContent = ({ indicators }: ProjectHealthBarContentProps): JSX.Element | null => {
  const theme = useTheme();
  const { strings } = useLocalization();
  const exportContext = useContext(ReportExportContext);
  const selection = exportContext?.selection;
  const selectedIndicators = useMemo(() => getExportProgressIndicators(indicators, selection), [indicators, selection]);

  const counts = useMemo(() => {
    const countOf = (status: ReportIndicatorStatus) =>
      selectedIndicators.filter((indicator) => indicator.status === status).length;

    return {
      achieved: countOf('Achieved'),
      noStatus: selectedIndicators.filter((indicator) => !indicator.status).length,
      offTrack: countOf('Off-Track'),
      onTrack: countOf('On-Track'),
      atRisk: countOf('At Risk'),
    };
  }, [selectedIndicators]);

  const barSegments = useMemo(
    () => [
      { color: theme.palette.TwClrBgSuccess, count: counts.achieved + counts.onTrack, key: 'achievedOnTrack' },
      { color: theme.palette.TwClrBgWarning, count: counts.atRisk, key: 'atRisk' },
      { color: theme.palette.TwClrBgDanger, count: counts.offTrack, key: 'offTrack' },
      { color: theme.palette.TwClrBaseGray300, count: counts.noStatus, key: 'noStatus' },
    ],
    [counts, theme]
  );

  const legendEntries = useMemo(
    () => [
      { color: theme.palette.TwClrBgSuccess, count: counts.achieved, label: strings.ACHIEVED },
      { color: theme.palette.TwClrBgSuccess, count: counts.onTrack, label: strings.ON_TRACK },
      { color: theme.palette.TwClrBgWarning, count: counts.atRisk, label: strings.AT_RISK },
      { color: theme.palette.TwClrBgDanger, count: counts.offTrack, label: strings.OFF_TRACK },
      { color: theme.palette.TwClrBaseGray300, count: counts.noStatus, label: strings.NO_STATUS },
    ],
    [counts, strings, theme]
  );

  if (indicators.length === 0) {
    return null;
  }

  return (
    <Box
      sx={[
        {
          border: `1px solid ${theme.palette.TwClrBaseGray100}`,
          borderRadius: theme.spacing(1),
          marginBottom: theme.spacing(3),
          padding: theme.spacing(2),
          width: '100%',
        },
        ...(Array.isArray(reportExportUncheckedContentSx)
          ? reportExportUncheckedContentSx
          : [reportExportUncheckedContentSx]),
      ]}
    >
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
        }}
      >
        <ReportExportCheckbox section='projectHealth'>
          <strong>{strings.PROJECT_HEALTH}</strong>
        </ReportExportCheckbox>
      </Box>

      <Box
        sx={{
          borderRadius: theme.spacing(0.5),
          display: 'flex',
          height: theme.spacing(1),
          marginTop: theme.spacing(2),
          overflow: 'hidden',
        }}
      >
        {barSegments
          .filter((segment) => segment.count > 0)
          .map((segment) => (
            <Box
              key={segment.key}
              sx={{
                bgcolor: segment.color,
                flexGrow: segment.count,
              }}
            />
          ))}
      </Box>

      <Box
        sx={{
          columnGap: theme.spacing(3),
          display: 'flex',
          flexWrap: 'wrap',
          marginTop: theme.spacing(1.5),
          rowGap: theme.spacing(1),
        }}
      >
        {legendEntries.map((entry) => (
          <Box
            key={entry.label}
            sx={{
              alignItems: 'center',
              columnGap: theme.spacing(1),
              display: 'flex',
            }}
          >
            <Box
              sx={{
                bgcolor: entry.color,
                borderRadius: '50%',
                height: theme.spacing(1),
                width: theme.spacing(1),
              }}
            />

            <Typography
              sx={{
                fontSize: '14px',
              }}
            >{`${entry.count} ${entry.label}`}</Typography>
          </Box>
        ))}
      </Box>
    </Box>
  );
};

type ProjectHealthBarProps = {
  reportId?: number;
};

const ProjectHealthBar = ({ reportId }: ProjectHealthBarProps): JSX.Element | null => {
  const { report } = useOneAcceleratorReport(reportId);

  const indicators = useMemo(() => getProgressIndicators(report), [report]);

  return <ProjectHealthBarContent indicators={indicators} />;
};

export default ProjectHealthBar;
