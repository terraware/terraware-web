import React, { useCallback, useId, useState } from 'react';

import { Box, Radio, RadioGroup, Typography } from '@mui/material';
import { Button, DialogBox, Icon, Message } from '@terraware/web-components';

import { useTrackModalAbandonment } from 'src/hooks/useTrackModalAbandonment';
import { useLocalization } from 'src/providers';
import {
  PlotCountsPreviewPayload,
  PlotSettingPreviewPayload,
  PlotSettingsResponsePayload,
  usePreviewPlotSettingsQuery,
} from 'src/queries/generated/plotSettings';

import PlotPrecisionReview from './PlotPrecisionReview';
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
  const descriptions: Record<PlotPrecisionLevel, string> = {
    'Very Low': strings.GOOD_FOR_A_QUICK_CHECK_THAT_PLANTS_ARE_ESTABLISHING,
    Low: strings.GOOD_FOR_SPOTTING_MAJOR_PROBLEMS,
    Medium: strings.GOOD_FOR_TRACKING_TRENDS_AND_SPOTTING_PROBLEM_AREAS,
    High: strings.CLOSE_TO_THE_STANDARD_TERRAFORMATION_USES_FOR_ITS_CARBON_PROJECTS,
    'Very High': strings.GOOD_WHEN_YOU_NEED_THE_MOST_RELIABLE_NUMBERS,
  };
  const calculationDetails = [
    [strings.WHAT_USUALLY_MEANS, strings.NINE_TIMES_OUT_OF_TEN_YOUR_ESTIMATE_WILL_FALL_WITHIN_THE_STATED_RANGE],
    [strings.WHY_PLOT_COUNT_MATTERS, strings.EACH_PLOT_IS_A_SAMPLE_OF_YOUR_STRATUM],
    [strings.WHY_VARIABILITY_MATTERS, strings.VARIABILITY_IS_HOW_MUCH_PLANT_DENSITY_DIFFERS_FROM_PLOT_TO_PLOT],
    [strings.WHAT_THIS_COVERS, strings.THESE_FIGURES_ARE_FOR_PLANT_DENSITY],
    [strings.THE_MATH, strings.PRECISION_FORMULA_WITH_90_PERCENT_CONFIDENCE],
  ];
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
  } = usePreviewPlotSettingsQuery({
    id: siteId,
    updatePlotSettingsRequestPayload: { defaultPlotPrecisionLevel: settings.defaultPlotPrecisionLevel },
  });
  const [
    previewChange,
    { data: review, originalArgs: reviewedChange, isLoading: isPreparing, isError: reviewError, reset: resetReview },
  ] = usePreviewPlotSettingsMutation();
  const [updateSettings, { isLoading: isSaving, isError: saveError, reset: resetSave }] =
    useUpdatePlotSettingsMutation();
  const markSubmitted = useTrackModalAbandonment('plot_precision_edit', true);
  const defaultPlotPrecisionLevel = settings.defaultPlotPrecisionLevel;
  const loadPreview = useCallback(() => {
    void refetch();
  }, [refetch]);

  const hasChanges =
    level !== defaultPlotPrecisionLevel ||
    settings.strata.some(({ settings: stratumSettings }) =>
      stratumSettings.some((setting) => setting.mode !== 'Precision Level' || setting.plotPrecisionLevel !== level)
    );
  const hasAvailableCounts = data?.strata.every((stratum) =>
    stratum.settings.every((setting) => hasPlotCounts(getLevelCounts(setting, level)))
  );
  const reviewChanges = useCallback(() => {
    void previewChange({
      id: siteId,
      updatePlotSettingsRequestPayload: {
        defaultPlotPrecisionLevel: level,
        strata: settings.strata.map(({ stratumId }) => ({
          stratumId,
          mode: 'Precision Level',
          plotPrecisionLevel: level,
        })),
      },
    });
  }, [level, previewChange, settings.strata, siteId]);

  const backToPicker = useCallback(() => {
    resetSave();
    resetReview();
  }, [resetReview, resetSave]);

  const confirm = useCallback(() => {
    if (reviewedChange) {
      void updateSettings(reviewedChange).then((result) => {
        if ('data' in result) {
          markSubmitted();
          onClose();
        }
      });
    }
  }, [markSubmitted, onClose, reviewedChange, updateSettings]);

  const pickerTitle = strings.formatString(strings.SET_PRECISION_FOR, siteName).toString();
  if (review) {
    return (
      <DialogBox
        onClose={isSaving ? undefined : onClose}
        open
        scrolled
        size='medium'
        title={strings.REVIEW_PRECISION_CHANGES}
        middleButtons={[
          <Button key='back' label={strings.BACK} onClick={backToPicker} priority='secondary' disabled={isSaving} />,
          <Button key='confirm' label={strings.CONFIRM} onClick={confirm} disabled={isSaving} />,
        ]}
      >
        <PlotPrecisionReview level={level} settings={settings} review={review} />
        {saveError && <Message body={strings.SOMETHING_WENT_WRONG} priority='critical' type='page' />}
        {isSaving && <Typography role='status'>{strings.LOADING}</Typography>}
      </DialogBox>
    );
  }

  return (
    <DialogBox
      onClose={onClose}
      open
      scrolled
      size='x-large'
      title={pickerTitle}
      middleButtons={[
        <Button key='cancel' label={strings.CANCEL} onClick={onClose} priority='secondary' />,
        isError ? (
          <Button key='retry' label={strings.RETRY} onClick={loadPreview} />
        ) : (
          <Button
            key='review'
            label={strings.REVIEW_PRECISION_CHANGES}
            onClick={reviewChanges}
            disabled={!hasAvailableCounts || !hasChanges || isPreparing}
          />
        ),
      ]}
    >
      {reviewError && <Message body={strings.SOMETHING_WENT_WRONG} priority='critical' type='page' />}
      {isPreparing && <Typography role='status'>{strings.LOADING}</Typography>}
      {isError ? (
        <Message body={strings.SOMETHING_WENT_WRONG} priority='critical' type='page' />
      ) : !data ? (
        <Typography role='status'>{strings.LOADING}</Typography>
      ) : (
        <RadioGroup aria-label={pickerTitle} onChange={selectLevel} value={level} sx={{ gap: 2 }}>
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
                  sx={{ cursor: isPreparing ? 'default' : 'pointer' }}
                >
                  <Box component='span' display='flex' alignItems='center' gap={1}>
                    <Radio
                      disabled={isPreparing}
                      value={option}
                      slotProps={{ input: { 'aria-labelledby': labelId } }}
                      sx={{ padding: 0 }}
                    />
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
                  <Box component='span' flexBasis='100%' textAlign='start'>
                    <Typography component='span' display='block'>
                      {descriptions[option]}
                    </Typography>
                    {strata.map(({ stratumId, name, counts }) => {
                      const expected = counts?.expectedPrecision;
                      if (!hasPlotCounts(counts) || typeof expected !== 'number') {
                        return null;
                      }
                      const plotCount = counts.numPermanentPlots + counts.numTemporaryPlots;
                      return plotCount > 1 ? (
                        <Typography component='span' display='block' key={stratumId}>
                          {strings.formatString(
                            strings.FOR_X_DENSITY_ESTIMATE_WILL_USUALLY_BE_WITHIN_Y_USING_Z_PLOTS,
                            name,
                            percent.format(expected / 100),
                            plotCount.toLocaleString(locale)
                          )}
                        </Typography>
                      ) : null;
                    })}
                  </Box>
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
                      {strings.HOW_WE_CALCULATE_THIS}
                      <Box component='span' aria-hidden='true' display='flex'>
                        <Icon name='chevronDown' size='medium' fillColor='currentColor' />
                      </Box>
                    </Box>
                    {calculationDetails.map(([heading, body]) => (
                      <Typography key={heading} marginTop={1}>
                        <strong>{heading}</strong> {body}
                      </Typography>
                    ))}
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
