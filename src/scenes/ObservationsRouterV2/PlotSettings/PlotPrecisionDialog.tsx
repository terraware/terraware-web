import React, { useCallback, useState } from 'react';

import { Box, FormControlLabel, Radio, RadioGroup, Typography } from '@mui/material';
import { Button, DialogBox, Message } from '@terraware/web-components';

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
      size='large'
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
            const strata = data.strata.map((stratum) => {
              const monitoring = stratum.settings.find(({ observationType }) => observationType === 'Monitoring');
              return { ...stratum, counts: monitoring ? getLevelCounts(monitoring, option) : undefined };
            });

            return (
              <Box
                key={option}
                border={1}
                borderColor='TwClrBrdrTertiary'
                borderRadius={2}
                bgcolor={selected ? 'TwClrBgSecondary' : undefined}
                padding={2}
              >
                <Box display='flex' flexWrap='wrap' alignItems='start' justifyContent='space-between' gap={1}>
                  <FormControlLabel
                    control={<Radio sx={{ padding: 0, marginInlineEnd: 1 }} />}
                    label={labels[option]}
                    value={option}
                    sx={{ m: 0, '& .MuiFormControlLabel-label': { fontWeight: selected ? 600 : 400 } }}
                  />
                  <Box marginInlineStart='auto' textAlign='end'>
                    {strata.map(({ stratumId, name, counts }) => {
                      if (!hasPlotCounts(counts)) {
                        return (
                          <Typography key={stratumId}>
                            {strings.formatString(strings.X_COLON_Y, name, strings.PLOT_COUNT_UNAVAILABLE)}
                          </Typography>
                        );
                      }
                      const { numPermanentPlots, numTemporaryPlots } = counts;
                      const total = numPermanentPlots + numTemporaryPlots;
                      return (
                        <Typography key={stratumId}>
                          {strings.formatString(
                            strings.X_COLON_Y,
                            name,
                            strings
                              .formatString(
                                total === 1 ? strings.X_PLOT : strings.X_PLOTS,
                                total.toLocaleString(locale)
                              )
                              .toString()
                          )}
                          {selected && (
                            <>
                              {' · '}
                              {strings.formatString(
                                strings.X_COLON_Y,
                                strings.PERMANENT_PLOTS,
                                numPermanentPlots.toLocaleString(locale)
                              )}
                              {' · '}
                              {strings.formatString(
                                strings.X_COLON_Y,
                                strings.TEMPORARY_PLOTS,
                                numTemporaryPlots.toLocaleString(locale)
                              )}
                            </>
                          )}
                        </Typography>
                      );
                    })}
                  </Box>
                </Box>
                {selected && (
                  <Box component='details' marginTop={1} sx={{ textAlign: 'start' }}>
                    <Box component='summary' sx={{ color: 'TwClrTxtSecondary', cursor: 'pointer', marginBottom: 1 }}>
                      {strings.HOW_IS_THIS_CALCULATED}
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
