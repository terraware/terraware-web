import React, { useCallback, useId, useState } from 'react';

import { Box, Radio, RadioGroup, Typography } from '@mui/material';
import { Button, DialogBox, Icon, Message } from '@terraware/web-components';

import { useLocalization } from 'src/providers';
import { usePlotSettingsPreviewQuery } from 'src/queries/extensions/plantingSites';
import {
  PlotCountsPreviewPayload,
  PlotSettingPreviewPayload,
  PlotSettingsResponsePayload,
} from 'src/queries/generated/plantingSites';

import { PlotPrecisionLevel, usePlotPrecisionLabels } from './StratumPlotSettingsTable';

const levels: PlotPrecisionLevel[] = ['Very Low', 'Low', 'Medium', 'High', 'Very High'];

const getLevelCounts = (setting: PlotSettingPreviewPayload, level: PlotPrecisionLevel) =>
  setting.precisionLevels.find(({ plotPrecisionLevel }) => plotPrecisionLevel === level)?.counts;

const hasPlotCounts = (
  counts: PlotCountsPreviewPayload | undefined
): counts is PlotCountsPreviewPayload & { numPermanentPlots: number; numTemporaryPlots: number } =>
  typeof counts?.numPermanentPlots === 'number' && typeof counts.numTemporaryPlots === 'number';

type Props = {
  siteId: number;
  siteName: string;
  settings: PlotSettingsResponsePayload;
  onClose: () => void;
};

const PlotPrecisionDialog = ({ siteId, siteName, settings, onClose }: Props) => {
  const { activeLocale, strings } = useLocalization();
  const locale = activeLocale ?? undefined;
  const percent = new Intl.NumberFormat(locale, { style: 'percent' });
  const labels = usePlotPrecisionLabels();
  const radioId = useId();
  const [level, setLevel] = useState(settings.defaultPlotPrecisionLevel);
  const selectLevel = useCallback((_event: React.ChangeEvent<HTMLInputElement>, value: string) => {
    const selectedLevel = levels.find((option) => option === value);
    if (selectedLevel) {
      setLevel(selectedLevel);
    }
  }, []);
  const {
    currentData: data,
    isError,
    refetch,
  } = usePlotSettingsPreviewQuery({
    id: siteId,
    updatePlotSettingsRequestPayload: { defaultPlotPrecisionLevel: settings.defaultPlotPrecisionLevel },
  });
  const loadPreview = useCallback(() => {
    void refetch();
  }, [refetch]);

  const title = strings.formatString(strings.SET_PRECISION_FOR, siteName).toString();

  return (
    <DialogBox
      onClose={onClose}
      open
      scrolled
      size='x-large'
      title={title}
      middleButtons={[
        <Button key='cancel' label={strings.CANCEL} onClick={onClose} priority='secondary' />,
        ...(isError ? [<Button key='retry' label={strings.RETRY} onClick={loadPreview} />] : []),
      ]}
    >
      {isError ? (
        <Message body={strings.SOMETHING_WENT_WRONG} priority='critical' type='page' />
      ) : !data ? (
        <Typography role='status'>{strings.LOADING}</Typography>
      ) : (
        <RadioGroup aria-label={title} onChange={selectLevel} value={level} sx={{ gap: 2 }}>
          {levels.map((option) => {
            const selected = option === level;
            const labelId = `${radioId}-${option.replace(' ', '-')}`;
            const strata = data.strata.map((stratum) => {
              const monitoring = stratum.settings.find(({ observationType }) => observationType === 'Monitoring');
              return { ...stratum, counts: monitoring ? getLevelCounts(monitoring, option) : undefined };
            });
            const availableCounts = strata.map((stratum) => stratum.counts).filter(hasPlotCounts);
            const total =
              availableCounts.length === strata.length
                ? availableCounts.reduce(
                    (sum, { numPermanentPlots, numTemporaryPlots }) => sum + numPermanentPlots + numTemporaryPlots,
                    0
                  )
                : undefined;

            return (
              <Box
                key={option}
                border={1}
                borderColor='TwClrBrdrTertiary'
                borderRadius={2}
                bgcolor={selected ? 'TwClrBgSecondary' : undefined}
              >
                <Box
                  component='label'
                  display='flex'
                  flexWrap='wrap'
                  alignItems='start'
                  justifyContent='space-between'
                  gap={1}
                  padding={2}
                  sx={{ cursor: 'pointer' }}
                >
                  <Box component='span' display='flex' alignItems='center' gap={1}>
                    <Radio value={option} slotProps={{ input: { 'aria-labelledby': labelId } }} sx={{ padding: 0 }} />
                    <Typography component='span' id={labelId} fontWeight={selected ? 600 : 400}>
                      {labels[option]}
                    </Typography>
                  </Box>
                  <Typography component='span' marginInlineStart='auto' textAlign='end'>
                    {total === undefined
                      ? strings.PLOT_COUNT_UNAVAILABLE
                      : strings.formatString(
                          total === 1 ? strings.X_PLOT : strings.X_PLOTS,
                          total.toLocaleString(locale)
                        )}
                  </Typography>
                </Box>
                {selected && (
                  <Box
                    component='details'
                    padding={2}
                    paddingTop={0}
                    sx={{ textAlign: 'start', '&[open] summary svg': { transform: 'rotate(180deg)' } }}
                  >
                    <Box
                      component='summary'
                      display='flex'
                      alignItems='center'
                      gap={0.5}
                      width='fit-content'
                      marginInlineStart='auto'
                      sx={{
                        color: 'TwClrTxtSecondary',
                        cursor: 'pointer',
                        '&::-webkit-details-marker': { display: 'none' },
                        'details[open] &': { marginBottom: 1 },
                      }}
                    >
                      {strings.HOW_IS_THIS_CALCULATED}
                      <Box component='span' aria-hidden='true' display='flex'>
                        <Icon name='chevronDown' size='medium' fillColor='currentColor' />
                      </Box>
                    </Box>
                    <Typography>{strings.PRECISION_USES_ESTIMATED_TREE_DENSITY_VARIABILITY}</Typography>
                    {strata.map(({ stratumId, name, counts }) => {
                      const expected = counts?.expectedPrecision;
                      return typeof expected === 'number' &&
                        (counts?.numPermanentPlots ?? 0) + (counts?.numTemporaryPlots ?? 0) > 1 ? (
                        <Typography key={stratumId}>
                          {strings.formatString(
                            strings.X_DENSITY_ESTIMATE_IS_WITHIN_ABOUT_Y_NINE_TIMES_OUT_OF_TEN,
                            name,
                            `±${percent.format(expected / 100)}`
                          )}
                        </Typography>
                      ) : null;
                    })}
                  </Box>
                )}
              </Box>
            );
          })}
        </RadioGroup>
      )}
    </DialogBox>
  );
};

export default PlotPrecisionDialog;
