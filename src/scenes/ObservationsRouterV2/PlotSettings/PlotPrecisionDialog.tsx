import React, { useCallback, useId, useMemo, useState } from 'react';

import { Box, Radio, RadioGroup, TextField, Typography } from '@mui/material';
import { skipToken } from '@reduxjs/toolkit/query';
import { Button, DialogBox, Dropdown, Icon, Message } from '@terraware/web-components';

import { useLocalization } from 'src/providers';
import { ObservationStratumVariabilityPayload } from 'src/queries/generated/plantingSites';
import {
  PlotCountsPreviewPayload,
  PlotSelectionSettingPayload,
  PlotSettingPreviewPayload,
  PlotSettingsResponsePayload,
  SimpleErrorResponsePayload,
  UpdateStratumPlotSettingPayload,
  usePreviewPlotSettingsQuery,
} from 'src/queries/generated/plotSettings';
import useDebounce from 'src/utils/useDebounce';

import PlotPlacementWarning from './PlotPlacementWarning';
import { PlotPrecisionLevel, usePlotPrecisionLabels } from './StratumPlotSettingsTable';

const levels: PlotPrecisionLevel[] = ['Very Low', 'Low', 'Medium', 'High', 'Very High'];
const confidenceLevels = [70, 80, 90, 95, 99] as const;
const stratumOptions = [...levels, 'Custom', 'Direct'] as const;
type PrecisionOption = (typeof stratumOptions)[number];
const isPreset = (option: PrecisionOption): option is PlotPrecisionLevel => option !== 'Custom' && option !== 'Direct';
const maxTotalPlots = 10000;

const parsePercentage = (value: string, min: number, max: number) => {
  const parsed = /^\d+([.,]\d)?$/.test(value) ? Number(value.replace(',', '.')) : NaN;
  return parsed >= min && parsed <= max ? parsed : undefined;
};

const parsePlotCount = (value: string, min: number) => {
  const count = /^\d+$/.test(value) ? Number(value) : NaN;
  return count >= min && count <= maxTotalPlots ? count : undefined;
};

const getLevelCounts = (setting: PlotSettingPreviewPayload, level: PlotPrecisionLevel) =>
  setting.precisionLevels.find(({ plotPrecisionLevel }) => plotPrecisionLevel === level)?.counts;

const hasPlotCounts = (
  counts: PlotCountsPreviewPayload | undefined
): counts is PlotCountsPreviewPayload & { numPermanentPlots: number; numTemporaryPlots: number } =>
  typeof counts?.numPermanentPlots === 'number' && typeof counts.numTemporaryPlots === 'number';

export type PlotPrecisionSelection = {
  setting: Omit<UpdateStratumPlotSettingPayload, 'stratumId' | 'observationType'>;
  plotCount?: number;
};

type Props = {
  siteId: number;
  siteName: string;
  settings: PlotSettingsResponsePayload;
  initialLevel: PlotPrecisionLevel;
  initialSetting?: Partial<PlotSelectionSettingPayload>;
  stratumId?: number;
  variabilitySnapshot?: ObservationStratumVariabilityPayload;
  onClose: () => void;
  onSelect: (selection: PlotPrecisionSelection) => void;
};

const PlotPrecisionDialog = ({
  siteId,
  siteName,
  settings,
  initialLevel,
  initialSetting,
  stratumId,
  variabilitySnapshot,
  onClose,
  onSelect,
}: Props) => {
  const { activeLocale, strings } = useLocalization();
  const locale = activeLocale ?? undefined;
  const percent = new Intl.NumberFormat(locale, { style: 'percent' });
  const labels = {
    ...usePlotPrecisionLabels(),
    Custom: strings.CUSTOM_STATISTICAL_INPUTS,
    Direct: strings.SET_PLOT_COUNTS_DIRECTLY,
  };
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
  const options = stratumId === undefined ? levels : stratumOptions;
  const [selectedOption, setSelectedOption] = useState<PrecisionOption>(
    stratumId !== undefined && (initialSetting?.mode === 'Custom' || initialSetting?.mode === 'Direct')
      ? initialSetting.mode
      : initialLevel
  );
  const [confidence, setConfidence] = useState(
    confidenceLevels.find((option) => option === initialSetting?.confidenceLevel) ??
      (initialSetting?.mode === 'Custom' ? undefined : 90)
  );
  const [inputs, setInputs] = useState({
    margin: String(initialSetting?.targetMarginOfError ?? 15),
    variability: String(initialSetting?.variability ?? 30),
    permanent: String(initialSetting?.numPermanentPlots ?? 1),
    temporary: String(initialSetting?.numTemporaryPlots ?? 0),
  });
  const changeInput = useCallback(({ target: { name: field, value } }: React.ChangeEvent<HTMLInputElement>) => {
    setInputs((previous) => ({ ...previous, [field]: value }));
  }, []);
  const changeConfidence = useCallback((value: string) => {
    const selected = confidenceLevels.find((option) => String(option) === value);
    if (selected !== undefined) {
      setConfidence(selected);
    }
  }, []);
  const selectOption = useCallback(
    (_event: React.ChangeEvent<HTMLInputElement>, value: string) => {
      const selected = options.find((option) => option === value);
      if (selected) {
        setSelectedOption(selected);
      }
    },
    [options]
  );
  const margin = parsePercentage(inputs.margin, 5, 25);
  const variability = parsePercentage(inputs.variability, 1, 200);
  const custom = selectedOption === 'Custom';
  const direct = selectedOption === 'Direct';
  const presetSelected = isPreset(selectedOption);
  const permanent = parsePlotCount(inputs.permanent, 1);
  const temporary = parsePlotCount(inputs.temporary, 0);
  const directTotal = permanent !== undefined && temporary !== undefined ? permanent + temporary : undefined;
  const overLimit = directTotal !== undefined && directTotal > maxTotalPlots;
  const liveSetting = useMemo<PlotPrecisionSelection['setting'] | undefined>(() => {
    if (custom && confidence !== undefined && margin !== undefined && variability !== undefined) {
      return { mode: 'Custom', confidenceLevel: confidence, targetMarginOfError: margin, variability };
    }
    if (direct && permanent !== undefined && temporary !== undefined && !overLimit) {
      return { mode: 'Direct', numPermanentPlots: permanent, numTemporaryPlots: temporary };
    }
    return undefined;
  }, [confidence, custom, direct, margin, overLimit, permanent, temporary, variability]);
  const debouncedSetting = useDebounce(liveSetting, 250);
  const {
    currentData: data,
    isError,
    refetch,
  } = usePreviewPlotSettingsQuery({
    id: siteId,
    updatePlotSettingsRequestPayload: { defaultPlotPrecisionLevel: settings.defaultPlotPrecisionLevel },
  });
  const {
    currentData: liveData,
    error: liveQueryError,
    isError: liveError,
    isFetching: liveFetching,
    refetch: refetchLive,
  } = usePreviewPlotSettingsQuery(
    stratumId !== undefined && liveSetting && liveSetting === debouncedSetting
      ? {
          id: siteId,
          updatePlotSettingsRequestPayload: {
            defaultPlotPrecisionLevel: settings.defaultPlotPrecisionLevel,
            strata: [{ stratumId, ...liveSetting }],
          },
        }
      : skipToken
  );
  const { currentData: presetData } = usePreviewPlotSettingsQuery(
    presetSelected
      ? {
          id: siteId,
          updatePlotSettingsRequestPayload: {
            defaultPlotPrecisionLevel: stratumId === undefined ? selectedOption : settings.defaultPlotPrecisionLevel,
            strata: (stratumId === undefined ? settings.strata.map((stratum) => stratum.stratumId) : [stratumId]).map(
              (id) => ({ stratumId: id, mode: 'Precision Level', plotPrecisionLevel: selectedOption })
            ),
          },
        }
      : skipToken
  );
  const loadPreview = useCallback(() => {
    void refetch();
  }, [refetch]);
  const loadLivePreview = useCallback(() => {
    void refetchLive();
  }, [refetchLive]);

  const liveErrorMessage =
    liveQueryError && 'status' in liveQueryError && liveQueryError.status === 400
      ? (liveQueryError.data as SimpleErrorResponsePayload | undefined)?.error?.message
      : undefined;
  const exceedsPlotLimit =
    liveErrorMessage === 'Permanent plot count must not exceed 10000' ||
    liveErrorMessage === 'Temporary plot count must not exceed 10000' ||
    liveErrorMessage === 'Calculated plot counts exceed supported limits';
  const scopedStrata = data?.strata.filter((stratum) => stratumId === undefined || stratum.stratumId === stratumId);
  const liveCounts = liveData?.strata
    .find((stratum) => stratum.stratumId === stratumId)
    ?.settings.find(({ observationType }) => observationType === 'Monitoring')?.proposed;
  const placementStrata = (presetSelected ? presetData : liveSetting && !liveFetching ? liveData : undefined)?.strata
    .filter((stratum) => stratumId === undefined || stratum.stratumId === stratumId)
    .map(({ name: stratumName, settings: previewSettings }) => ({
      name: stratumName,
      counts: previewSettings.find(({ observationType }) => observationType === 'Monitoring')?.proposed,
    }));
  const livePending = !!liveSetting && (liveSetting !== debouncedSetting || liveFetching);
  const hasAvailableCounts = presetSelected
    ? scopedStrata &&
      (stratumId === undefined || scopedStrata.length > 0) &&
      scopedStrata.every((stratum) =>
        stratum.settings.every((setting) => hasPlotCounts(getLevelCounts(setting, selectedOption)))
      )
    : !!liveSetting && !liveFetching && !liveError && hasPlotCounts(liveCounts);
  const monitoring = scopedStrata?.[0]?.settings.find(({ observationType }) => observationType === 'Monitoring');
  const selectedCounts = presetSelected ? monitoring && getLevelCounts(monitoring, selectedOption) : liveCounts;
  const plotCount = hasPlotCounts(selectedCounts)
    ? selectedCounts.numPermanentPlots + selectedCounts.numTemporaryPlots
    : undefined;
  const applyOption = useCallback(() => {
    if (presetSelected) {
      onSelect({ setting: { mode: 'Precision Level', plotPrecisionLevel: selectedOption }, plotCount });
    } else if (liveSetting) {
      onSelect({ setting: liveSetting, plotCount });
    }
  }, [liveSetting, onSelect, plotCount, presetSelected, selectedOption]);
  const name = settings.strata.find((stratum) => stratum.stratumId === stratumId)?.name ?? siteName;
  const title = strings.formatString(strings.SET_PRECISION_FOR, name).toString();
  const decimal = new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const measured = variabilitySnapshot?.measuredVariability;
  const range = variabilitySnapshot?.plausibleVariabilityRange;
  const variabilityHint =
    variabilitySnapshot &&
    measured !== undefined &&
    range &&
    strings.formatString(
      strings.LAST_MEASURED_X_LIKELY_Y_TO_Z_FROM_N_PLOTS,
      decimal.format(measured),
      decimal.format(range.low),
      decimal.format(range.high),
      variabilitySnapshot.sampledPlotCount.toLocaleString(locale)
    );

  const expectedPrecision = (
    <Typography marginTop={2} sx={{ display: 'grid', placeItems: 'center', minHeight: '1.5em' }}>
      {livePending ? (
        <Box
          component='span'
          display='flex'
          role='progressbar'
          aria-label={strings.LOADING}
          sx={{ animation: 'Spin 1s infinite linear' }}
        >
          <Icon name='spinner' style={{ width: '1em', height: '1em' }} />
        </Box>
      ) : (
        liveCounts &&
        strings.formatString(
          strings.EXPECTED_PRECISION_X,
          typeof liveCounts.expectedPrecision === 'number'
            ? `±${percent.format(liveCounts.expectedPrecision / 100)}`
            : strings.NOT_AVAILABLE
        )
      )}
    </Typography>
  );
  const customInputs = (
    <Box display='flex' flexDirection='column' gap={2} padding={2} paddingTop={0}>
      <Dropdown
        id={`${radioId}-confidence`}
        label={strings.CONFIDENCE_LEVEL}
        onChange={changeConfidence}
        options={confidenceLevels.map((value) => ({ value: String(value), label: percent.format(value / 100) }))}
        selectedValue={confidence === undefined ? undefined : String(confidence)}
        sx={{ textAlign: 'start' }}
      />
      <TextField
        label={strings.MARGIN_OF_ERROR_PERCENT}
        name='margin'
        value={inputs.margin}
        onChange={changeInput}
        error={margin === undefined}
        helperText={strings.formatString(strings.BETWEEN_X_AND_Y, decimal.format(5), decimal.format(25))}
        slotProps={{ htmlInput: { inputMode: 'decimal' } }}
      />
      <TextField
        label={strings.VARIABILITY_PERCENT}
        name='variability'
        value={inputs.variability}
        onChange={changeInput}
        error={variability === undefined}
        helperText={
          <>
            {strings.formatString(strings.BETWEEN_X_AND_Y, decimal.format(1), decimal.format(200))}
            {variabilityHint && <> {variabilityHint}</>}
          </>
        }
        slotProps={{ htmlInput: { inputMode: 'decimal' } }}
      />
      {expectedPrecision}
    </Box>
  );

  return (
    <DialogBox
      onClose={onClose}
      open
      scrolled
      size='x-large'
      title={title}
      middleButtons={[
        <Button key='cancel' label={strings.CANCEL} onClick={onClose} priority='secondary' />,
        isError || (liveError && !exceedsPlotLimit) ? (
          <Button key='retry' label={strings.RETRY} onClick={isError ? loadPreview : loadLivePreview} />
        ) : (
          <Button key='select' label={strings.SELECT_BUTTON} onClick={applyOption} disabled={!hasAvailableCounts} />
        ),
      ]}
    >
      {isError ? (
        <Message body={strings.SOMETHING_WENT_WRONG} priority='critical' type='page' />
      ) : !scopedStrata ? (
        <Typography role='status'>{strings.LOADING}</Typography>
      ) : (
        <RadioGroup aria-label={title} onChange={selectOption} value={selectedOption} sx={{ gap: 2 }}>
          {options.map((option) => {
            const selected = option === selectedOption;
            const preset = isPreset(option);
            const labelId = `${radioId}-${option.replace(' ', '-')}`;
            const strata = scopedStrata.map((stratum) => {
              const monitoringPreview = stratum.settings.find(
                ({ observationType }) => observationType === 'Monitoring'
              );
              const counts = preset
                ? monitoringPreview && getLevelCounts(monitoringPreview, option)
                : selected
                  ? liveCounts
                  : undefined;
              return { ...stratum, counts };
            });
            const availableCounts = strata.map((stratum) => stratum.counts).filter(hasPlotCounts);
            const previewTotal =
              (preset || selected) && availableCounts.length === strata.length
                ? availableCounts.reduce(
                    (sum, { numPermanentPlots, numTemporaryPlots }) => sum + numPermanentPlots + numTemporaryPlots,
                    0
                  )
                : undefined;
            const total = option === 'Direct' ? (selected && !overLimit ? directTotal : undefined) : previewTotal;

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
                      ? !preset && !liveError
                        ? strings.TO_BE_CALCULATED
                        : strings.PLOT_COUNT_UNAVAILABLE
                      : strings.formatString(
                          total === 1 ? strings.X_PLOT : strings.X_PLOTS,
                          total.toLocaleString(locale)
                        )}
                  </Typography>
                  {preset && (
                    <Box component='span' flexBasis='100%' textAlign='start'>
                      <Typography component='span' display='block'>
                        {descriptions[option]}
                      </Typography>
                      {stratumId !== undefined &&
                        strata.map(({ stratumId: rowId, name: rowName, counts }) => {
                          const expected = counts?.expectedPrecision;
                          if (!hasPlotCounts(counts) || typeof expected !== 'number') {
                            return null;
                          }
                          const rowPlotCount = counts.numPermanentPlots + counts.numTemporaryPlots;
                          return rowPlotCount > 1 ? (
                            <Typography component='span' display='block' key={rowId}>
                              {strings.formatString(
                                strings.FOR_X_DENSITY_ESTIMATE_WILL_USUALLY_BE_WITHIN_Y_USING_Z_PLOTS,
                                rowName,
                                percent.format(expected / 100),
                                rowPlotCount.toLocaleString(locale)
                              )}
                            </Typography>
                          ) : null;
                        })}
                    </Box>
                  )}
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
                    {preset ? (
                      calculationDetails.map(([heading, body]) => (
                        <Typography key={heading} marginTop={1}>
                          <strong>{heading}</strong> {body}
                        </Typography>
                      ))
                    ) : (
                      <Typography>
                        {option === 'Custom'
                          ? strings.YOUR_INPUTS_DETERMINE_HOW_MANY_PLOTS_YOU_NEED
                          : strings.THE_PLOTS_YOU_ENTER_REPLACE_THE_CALCULATED_COUNTS}
                      </Typography>
                    )}
                  </Box>
                )}
                {selected && option === 'Custom' && customInputs}
                {selected && placementStrata && (
                  <PlotPlacementWarning strata={placementStrata} sx={{ padding: 2, paddingTop: 0 }} />
                )}
              </Box>
            );
          })}
        </RadioGroup>
      )}
      {!isError && scopedStrata && direct && (
        <Box display='flex' flexDirection='column' gap={2} marginTop={2}>
          <TextField
            label={strings.PERMANENT_PLOTS}
            name='permanent'
            value={inputs.permanent}
            onChange={changeInput}
            error={permanent === undefined}
            helperText={strings.formatString(strings.BETWEEN_X_AND_Y, '1', maxTotalPlots.toLocaleString(locale))}
            slotProps={{ htmlInput: { inputMode: 'numeric' } }}
          />
          <TextField
            label={strings.TEMPORARY_PLOTS}
            name='temporary'
            value={inputs.temporary}
            onChange={changeInput}
            error={temporary === undefined || overLimit}
            helperText={
              overLimit
                ? strings.formatString(strings.TOTAL_PLOTS_CANNOT_EXCEED_X, maxTotalPlots.toLocaleString(locale))
                : strings.formatString(strings.BETWEEN_X_AND_Y, '0', maxTotalPlots.toLocaleString(locale))
            }
            slotProps={{ htmlInput: { inputMode: 'numeric' } }}
          />
        </Box>
      )}
      {!isError && scopedStrata && direct && expectedPrecision}
      {liveError && !isError && (
        <Message
          body={
            exceedsPlotLimit
              ? strings.formatString(strings.TOTAL_PLOTS_CANNOT_EXCEED_X, maxTotalPlots.toLocaleString(locale))
              : strings.SOMETHING_WENT_WRONG
          }
          priority='critical'
          type='page'
        />
      )}
    </DialogBox>
  );
};

export default PlotPrecisionDialog;
