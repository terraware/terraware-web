import React, { useCallback, useEffect, useState } from 'react';

import { Box, FormControlLabel, Radio, RadioGroup, Typography } from '@mui/material';
import { Button, DialogBox, Message } from '@terraware/web-components';

import { useLocalization } from 'src/providers';
import { PlotSettingsResponsePayload, usePreviewPlotSettingsMutation } from 'src/queries/generated/plantingSites';

import { PlotPrecisionLevel, usePlotPrecisionLabels } from './StratumPlotSettingsTable';

const levels: PlotPrecisionLevel[] = ['Very Low', 'Low', 'Medium', 'High', 'Very High'];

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
  const [preview, { data, isError }] = usePreviewPlotSettingsMutation();
  const defaultPlotPrecisionLevel = settings.defaultPlotPrecisionLevel;
  const loadPreview = useCallback(() => {
    void preview({ id: siteId, updatePlotSettingsRequestPayload: { defaultPlotPrecisionLevel } });
  }, [defaultPlotPrecisionLevel, preview, siteId]);

  useEffect(loadPreview, [loadPreview]);

  const title = strings.formatString(strings.SET_PRECISION_FOR, siteName).toString();

  return (
    <DialogBox
      onClose={onClose}
      open
      scrolled
      size='medium'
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
            const strata = data.strata.map((stratum) => ({
              ...stratum,
              counts: stratum.settings
                .find(({ observationType }) => observationType === 'Monitoring')
                ?.precisionLevels.find(({ plotPrecisionLevel }) => plotPrecisionLevel === option)?.counts,
            }));

            return (
              <Box
                key={option}
                border={1}
                borderColor={selected ? 'TwClrBrdrInfo' : 'TwClrBrdrTertiary'}
                borderRadius={2}
                paddingX={2}
                paddingBottom={1}
              >
                <FormControlLabel control={<Radio />} label={labels[option]} value={option} />
                {strata.map(({ stratumId, name, counts }) => {
                  const { numPermanentPlots, numTemporaryPlots } = counts ?? {};
                  if (typeof numPermanentPlots !== 'number' || typeof numTemporaryPlots !== 'number') {
                    return (
                      <Typography key={stratumId}>
                        {strings.formatString(strings.X_COLON_Y, name, strings.PLOT_COUNT_UNAVAILABLE)}
                      </Typography>
                    );
                  }
                  const total = numPermanentPlots + numTemporaryPlots;
                  return (
                    <Typography key={stratumId}>
                      {strings.formatString(
                        strings.X_COLON_Y,
                        name,
                        strings
                          .formatString(total === 1 ? strings.X_PLOT : strings.X_PLOTS, total.toLocaleString(locale))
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
                {selected && (
                  <Box component='details' marginTop={1}>
                    <summary>{strings.HOW_IS_THIS_CALCULATED}</summary>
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
