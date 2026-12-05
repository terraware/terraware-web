import React, { useCallback, useId, useState } from 'react';

import { Box, Radio, RadioGroup, Typography } from '@mui/material';
import { Button, DialogBox, Icon, Message } from '@terraware/web-components';

import { useLocalization } from 'src/providers';
import {
  PlotCountsPreviewPayload,
  PlotSettingPreviewPayload,
  PlotSettingsResponsePayload,
  UpdateStratumPlotSettingPayload,
  usePreviewPlotSettingsQuery,
} from 'src/queries/generated/plotSettings';

import { PlotPrecisionLevel, usePlotPrecisionLabels } from './StratumPlotSettingsTable';

const levels: PlotPrecisionLevel[] = ['Very Low', 'Low', 'Medium', 'High', 'Very High'];

const getLevelCounts = (setting: PlotSettingPreviewPayload, level: PlotPrecisionLevel) =>
  setting.precisionLevels.find(({ plotPrecisionLevel }) => plotPrecisionLevel === level)?.counts;

const hasPlotCounts = (
  counts: PlotCountsPreviewPayload | undefined
): counts is PlotCountsPreviewPayload & { numPermanentPlots: number; numTemporaryPlots: number } =>
  typeof counts?.numPermanentPlots === 'number' && typeof counts.numTemporaryPlots === 'number';

export type PlotPrecisionSelection = {
  setting: Omit<UpdateStratumPlotSettingPayload, 'stratumId'>;
  plotCount?: number;
};

type Props = {
  siteId: number;
  siteName: string;
  settings: PlotSettingsResponsePayload;
  initialLevel: PlotPrecisionLevel;
  stratumId?: number;
  onClose: () => void;
  onSelect: (selection: PlotPrecisionSelection) => void;
};

const PlotPrecisionDialog = ({ siteId, siteName, settings, initialLevel, stratumId, onClose, onSelect }: Props) => {
  const { activeLocale, strings } = useLocalization();
  const locale = activeLocale ?? undefined;
  const percent = new Intl.NumberFormat(locale, { style: 'percent' });
  const labels = usePlotPrecisionLabels();
  const calculationDetails = [
    [strings.WHAT_USUALLY_MEANS, strings.NINE_TIMES_OUT_OF_TEN_YOUR_ESTIMATE_WILL_FALL_WITHIN_THE_STATED_RANGE],
    [strings.WHY_PLOT_COUNT_MATTERS, strings.EACH_PLOT_IS_A_SAMPLE_OF_YOUR_STRATUM],
    [strings.WHY_VARIABILITY_MATTERS, strings.VARIABILITY_IS_HOW_MUCH_PLANT_DENSITY_DIFFERS_FROM_PLOT_TO_PLOT],
    [strings.WHAT_THIS_COVERS, strings.THESE_FIGURES_ARE_FOR_PLANT_DENSITY],
    [strings.THE_MATH, strings.PRECISION_FORMULA_WITH_90_PERCENT_CONFIDENCE],
  ];
  const radioId = useId();
  const [level, setLevel] = useState(initialLevel);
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
  } = usePreviewPlotSettingsQuery({
    id: siteId,
    updatePlotSettingsRequestPayload: { defaultPlotPrecisionLevel: settings.defaultPlotPrecisionLevel },
  });
  const loadPreview = useCallback(() => {
    void refetch();
  }, [refetch]);

  const scopedStrata = data?.strata.filter((stratum) => stratumId === undefined || stratum.stratumId === stratumId);
  const hasAvailableCounts =
    scopedStrata &&
    (stratumId === undefined || scopedStrata.length > 0) &&
    scopedStrata.every((stratum) => stratum.settings.every((setting) => hasPlotCounts(getLevelCounts(setting, level))));
  const monitoring = scopedStrata?.[0]?.settings.find(({ observationType }) => observationType === 'Monitoring');
  const selectedCounts = monitoring && getLevelCounts(monitoring, level);
  const plotCount = hasPlotCounts(selectedCounts)
    ? selectedCounts.numPermanentPlots + selectedCounts.numTemporaryPlots
    : undefined;
  const applyLevel = useCallback(
    () => onSelect({ setting: { mode: 'Precision Level', plotPrecisionLevel: level }, plotCount }),
    [level, onSelect, plotCount]
  );
  const name = settings.strata.find((stratum) => stratum.stratumId === stratumId)?.name ?? siteName;
  const title = strings.formatString(strings.SET_PRECISION_FOR, name).toString();

  return (
    <DialogBox
      onClose={onClose}
      open
      scrolled
      size='x-large'
      title={title}
      middleButtons={[
        <Button key='cancel' label={strings.CANCEL} onClick={onClose} priority='secondary' />,
        isError ? (
          <Button key='retry' label={strings.RETRY} onClick={loadPreview} />
        ) : (
          <Button key='select' label={strings.SELECT_BUTTON} onClick={applyLevel} disabled={!hasAvailableCounts} />
        ),
      ]}
    >
      {isError ? (
        <Message body={strings.SOMETHING_WENT_WRONG} priority='critical' type='page' />
      ) : !scopedStrata ? (
        <Typography role='status'>{strings.LOADING}</Typography>
      ) : (
        <RadioGroup aria-label={title} onChange={selectLevel} value={level} sx={{ gap: 2 }}>
          {levels.map((option) => {
            const selected = option === level;
            const labelId = `${radioId}-${option.replace(' ', '-')}`;
            const strata = scopedStrata.map((stratum) => {
              const monitoringPreview = stratum.settings.find(
                ({ observationType }) => observationType === 'Monitoring'
              );
              return { ...stratum, counts: monitoringPreview ? getLevelCounts(monitoringPreview, option) : undefined };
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
                    {stratumId !== undefined &&
                    total !== undefined &&
                    typeof selectedCounts?.expectedPrecision === 'number' ? (
                      <Typography>
                        {strings.formatString(
                          strings.X_AIMS_FOR_RESULTS_YOU_CAN_TRUST,
                          labels[option],
                          percent.format(selectedCounts.expectedPrecision / 100),
                          strings
                            .formatString(total === 1 ? strings.X_PLOT : strings.X_PLOTS, total.toLocaleString(locale))
                            .toString()
                        )}
                      </Typography>
                    ) : (
                      calculationDetails.map(([heading, body]) => (
                        <Typography key={heading} marginTop={1}>
                          <strong>{heading}</strong> {body}
                        </Typography>
                      ))
                    )}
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
