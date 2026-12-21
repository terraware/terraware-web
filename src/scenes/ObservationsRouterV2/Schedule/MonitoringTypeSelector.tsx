import { type JSX, useMemo } from 'react';

import { Box, FormControlLabel, Radio, RadioGroup, Typography, useTheme } from '@mui/material';

import { useLocalization } from 'src/providers';
import { getObservationTypeLabel } from 'src/types/Observations';
import { getRgbaFromHex } from 'src/utils/color';

import { MONITORING_TYPES, MonitoringType } from './monitoringTypes';
import { UpcomingObservationStartDates } from './useObservablePlantingSites';

interface MonitoringTypeSelectorProps {
  hasPlantings: boolean;
  onChange: (monitoringType: MonitoringType) => void;
  selectedMonitoringType: MonitoringType;
  upcomingObservationStartDates: UpcomingObservationStartDates;
}

const MonitoringTypeSelector = ({
  hasPlantings,
  onChange,
  selectedMonitoringType,
  upcomingObservationStartDates,
}: MonitoringTypeSelectorProps): JSX.Element => {
  const { strings } = useLocalization();
  const theme = useTheme();
  const monitoringTypes: MonitoringType[] = ['Baseline Survey', ...MONITORING_TYPES];

  const optionsContent = useMemo(
    (): Record<MonitoringType, { badge: string; description: string; title: string }> => ({
      'Baseline Survey': {
        badge: getObservationTypeLabel('Baseline Survey', strings),
        description: strings.RECORD_PLOT_CONDITIONS_AND_PLANTS_ALREADY_THERE,
        title: strings.MEASURE_MY_SITE_BEFORE_PLANTING,
      },
      Monitoring: {
        badge: getObservationTypeLabel('Monitoring', strings),
        description: strings.SCHEDULE_OBSERVATION_PLANT_MONITORING_DESCRIPTION,
        title: strings.SCHEDULE_OBSERVATION_PLANT_MONITORING_TITLE,
      },
      'Biomass Measurements': {
        badge: getObservationTypeLabel('Biomass Measurements', strings),
        description: strings.SCHEDULE_OBSERVATION_BIOMASS_MONITORING_DESCRIPTION,
        title: strings.SCHEDULE_OBSERVATION_BIOMASS_MONITORING_TITLE,
      },
    }),
    [strings]
  );

  return (
    <>
      <Typography
        color={theme.palette.TwClrTxtSecondary}
        sx={{
          fontSize: '14px',
          fontWeight: 400,
          lineHeight: '20px',
        }}
      >
        {strings.SCHEDULE_OBSERVATION_MONITORING_TYPE_LABEL}
      </Typography>
      <RadioGroup
        name='monitoringType'
        onChange={(_event, value) => onChange(value as MonitoringType)}
        value={selectedMonitoringType}
      >
        {monitoringTypes.map((monitoringType) => {
          const { badge, description, title } = optionsContent[monitoringType];
          const upcomingStartDate = upcomingObservationStartDates[monitoringType];
          const unavailableMessage =
            monitoringType === 'Baseline Survey'
              ? undefined
              : !hasPlantings
                ? strings.SCHEDULE_OBSERVATION_TYPE_REQUIRES_PLANTINGS
                : upcomingStartDate !== undefined
                  ? (strings.formatString(
                      strings.SCHEDULE_OBSERVATION_TYPE_ALREADY_SCHEDULED,
                      badge,
                      upcomingStartDate
                    ) as string)
                  : undefined;
          const disabled = unavailableMessage !== undefined;
          const selected = !disabled && selectedMonitoringType === monitoringType;

          return (
            <Box
              key={monitoringType}
              sx={{
                backgroundColor: selected
                  ? theme.palette.TwClrBgSuccessTertiary
                  : disabled
                    ? getRgbaFromHex(theme.palette.TwClrBgSecondary as string, 0.5)
                    : undefined,
                border: `1px solid ${selected ? theme.palette.TwClrBrdrSuccess : theme.palette.TwClrBrdrTertiary}`,
                borderRadius: theme.spacing(1),
                marginTop: theme.spacing(1),
                padding: theme.spacing(1, 2),
              }}
            >
              <FormControlLabel
                checked={selected}
                control={<Radio id={`monitoringType-${monitoringType}`} sx={{ alignSelf: 'flex-start' }} />}
                disabled={disabled}
                sx={{ alignItems: 'flex-start', margin: 0 }}
                label={
                  <Box
                    sx={{
                      paddingTop: theme.spacing(1),
                    }}
                  >
                    <Typography
                      color={theme.palette.TwClrTxt}
                      sx={{
                        fontSize: '16px',
                        fontWeight: 600,
                        lineHeight: '24px',
                      }}
                    >
                      {title}
                    </Typography>
                    <Typography
                      color={theme.palette.TwClrTxtSecondary}
                      sx={{
                        fontSize: '14px',
                        fontWeight: 400,
                        lineHeight: '20px',
                        paddingBottom: theme.spacing(1),
                      }}
                    >
                      {description}
                    </Typography>
                    <Box
                      sx={{
                        backgroundColor: theme.palette.TwClrBgSecondary,
                        border: `1px solid ${theme.palette.TwClrBrdrTertiary}`,
                        borderRadius: '16px',
                        display: 'inline-block',
                        padding: theme.spacing(0.5, 1.5),
                      }}
                    >
                      <Typography
                        color={disabled ? theme.palette.TwClrTxtSecondary : theme.palette.TwClrTxt}
                        sx={{
                          fontSize: '12px',
                          fontWeight: 500,
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {badge}
                      </Typography>
                    </Box>
                    {unavailableMessage !== undefined && (
                      <Typography
                        color={theme.palette.TwClrTxtDanger}
                        sx={{
                          fontSize: '14px',
                          fontWeight: 400,
                          lineHeight: '20px',
                          paddingTop: theme.spacing(1),
                        }}
                      >
                        {unavailableMessage}
                      </Typography>
                    )}
                  </Box>
                }
                value={monitoringType}
              />
            </Box>
          );
        })}
      </RadioGroup>
    </>
  );
};

export default MonitoringTypeSelector;
