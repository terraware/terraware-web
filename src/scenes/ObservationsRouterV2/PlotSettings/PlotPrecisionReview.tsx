import React, { useCallback } from 'react';
import { useStore } from 'react-redux';

import { Box, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography } from '@mui/material';
import { Button, DialogBox, Message } from '@terraware/web-components';

import { useTrackModalAbandonment } from 'src/hooks/useTrackModalAbandonment';
import { useLocalization } from 'src/providers';
import {
  PlaceablePlotCountsPreviewPayload,
  PlotSettingsPreviewResponsePayload,
  PlotSettingsResponsePayload,
  PreviewPlotSettingsApiArg,
  ResolvePlotCountRecommendationRequestPayload,
  api as plotSettingsApi,
  useAcceptPlotCountRecommendationMutation,
  usePreviewPlotSettingsQuery,
  useUpdatePlotSettingsMutation,
} from 'src/queries/generated/plotSettings';
import { AppStore } from 'src/redux/store';
import useSnackbar from 'src/utils/useSnackbar';

import PlotPlacementWarning from './PlotPlacementWarning';
import { PlotPrecisionLevel, usePlotPrecisionLabels } from './StratumPlotSettingsTable';
import useTrackPlotSettingsSave from './useTrackPlotSettingsSave';

const useAppStore = useStore.withTypes<AppStore>();

type SummaryProps = {
  change: PreviewPlotSettingsApiArg;
  siteWideLevel?: PlotPrecisionLevel;
  settings: PlotSettingsResponsePayload;
  review: PlotSettingsPreviewResponsePayload;
};

const PlotPrecisionSummary = ({ change, siteWideLevel, settings, review }: SummaryProps) => {
  const { activeLocale, strings } = useLocalization();
  const locale = activeLocale ?? undefined;
  const labels = usePlotPrecisionLabels();
  const affected = review.strata.filter(({ stratumId, settings: previewSettings }) => {
    if (!siteWideLevel) {
      return true;
    }
    const existing = settings.strata.find((stratum) => stratum.stratumId === stratumId);
    return (
      existing?.settings.some(
        (setting) => setting.mode !== 'Precision Level' || setting.plotPrecisionLevel !== siteWideLevel
      ) ||
      previewSettings.some(
        ({ current, proposed }) =>
          current.numPermanentPlots !== proposed.numPermanentPlots ||
          current.numTemporaryPlots !== proposed.numTemporaryPlots
      )
    );
  });
  const changedStrata = change.updatePlotSettingsRequestPayload.strata;
  const replacesOverrides = changedStrata?.some(
    ({ stratumId, mode, observationType }) =>
      mode === 'Precision Level' &&
      settings.strata
        .find((stratum) => stratum.stratumId === stratumId)
        ?.settings.some(
          (saved) =>
            (!observationType || saved.observationType === observationType) &&
            (saved.mode === 'Custom' || saved.mode === 'Direct')
        )
  );
  const formatCounts = ({ numPermanentPlots, numTemporaryPlots }: PlaceablePlotCountsPreviewPayload) => {
    const total = numPermanentPlots + numTemporaryPlots;
    return (
      <>
        <Box
          sx={{
            fontWeight: 600,
          }}
        >
          {total.toLocaleString(locale)}
        </Box>
        <div>
          {strings.formatString(strings.X_COLON_Y, strings.PERMANENT_PLOTS, numPermanentPlots.toLocaleString(locale))}
        </div>
        <div>
          {strings.formatString(strings.X_COLON_Y, strings.TEMPORARY_PLOTS, numTemporaryPlots.toLocaleString(locale))}
        </div>
      </>
    );
  };

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        gap: 2,
      }}
    >
      {siteWideLevel && (
        <Typography>
          {strings.formatString(strings.X_COLON_Y, strings.SITE_WIDE_DEFAULT, labels[siteWideLevel])}
        </Typography>
      )}
      <Message body={strings.CHANGES_START_WITH_THE_NEXT_OBSERVATION} priority='info' type='page' />
      {replacesOverrides && <Typography>{strings.THIS_REPLACES_ANY_CUSTOM_OR_DIRECT_PLOT_SETTINGS}</Typography>}
      <PlotPlacementWarning
        strata={affected
          .filter(({ stratumId }) => changedStrata?.some((stratum) => stratum.stratumId === stratumId))
          .map(({ name, settings: previewSettings }) => ({
            name,
            counts: previewSettings.find(({ observationType }) => observationType === 'Monitoring')?.proposed,
          }))}
      />
      {affected.length > 0 && (
        <TableContainer>
          <Table aria-label={strings.PLANT_MONITORING} size='small'>
            <TableHead>
              <TableRow>
                <TableCell>{strings.STRATUM}</TableCell>
                <TableCell>{strings.PLOTS_BEFORE}</TableCell>
                <TableCell>{strings.PLOTS_AFTER}</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {affected.map(({ stratumId, name, settings: previewSettings }) => {
                const monitoring = previewSettings.find(({ observationType }) => observationType === 'Monitoring');
                return (
                  <TableRow key={stratumId}>
                    <TableCell component='th' scope='row'>
                      {name}
                    </TableCell>
                    <TableCell>{monitoring ? formatCounts(monitoring.current) : '–'}</TableCell>
                    <TableCell>{monitoring ? formatCounts(monitoring.proposed) : '–'}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </Box>
  );
};

type ReviewDialogProps = {
  children: React.ReactNode;
  isSaving: boolean;
  isLoading?: boolean;
  canConfirm?: boolean;
  onRetry?: () => void;
  onConfirm: () => void;
  onClose: () => void;
};

const ReviewDialog = ({
  children,
  isSaving,
  isLoading,
  canConfirm = true,
  onRetry,
  onConfirm,
  onClose,
}: ReviewDialogProps) => {
  const { strings } = useLocalization();
  return (
    <DialogBox
      onClose={isSaving ? undefined : onClose}
      open
      scrolled
      size='large'
      title={strings.REVIEW_PRECISION_CHANGES}
      middleButtons={[
        <Button key='back' label={strings.BACK} onClick={onClose} priority='secondary' disabled={isSaving} />,
        onRetry ? (
          <Button key='retry' label={strings.RETRY} onClick={onRetry} />
        ) : (
          <Button
            key='confirm'
            label={strings.CONFIRM}
            onClick={onConfirm}
            disabled={!canConfirm || isLoading || isSaving}
          />
        ),
      ]}
    >
      {children}
      {(isLoading || isSaving) && <Typography role='status'>{strings.LOADING}</Typography>}
    </DialogBox>
  );
};

type Props = Omit<SummaryProps, 'review'> & {
  levelsPreviewed: PlotPrecisionLevel[];
  onClose: () => void;
  onSave: () => void;
};

const PlotPrecisionReview = ({ change, siteWideLevel, settings, levelsPreviewed, onClose, onSave }: Props) => {
  const { strings } = useLocalization();
  const markSubmitted = useTrackModalAbandonment('plot_settings_confirmation', true);
  const { trackSaved, trackSaveFailed } = useTrackPlotSettingsSave(change.id);
  const { currentData: review, isError, isFetching, refetch } = usePreviewPlotSettingsQuery(change);
  const [updateSettings, { isLoading: isSaving, isError: saveError }] = useUpdatePlotSettingsMutation();
  const retry = useCallback(() => {
    void refetch();
  }, [refetch]);
  const confirm = useCallback(() => {
    void updateSettings(change).then((result) => {
      if ('data' in result) {
        markSubmitted();
        trackSaved(
          settings,
          result.data,
          siteWideLevel
            ? { scope: 'site', source: 'editor', levels_previewed: levelsPreviewed }
            : {
                scope: 'strata',
                source: 'editor',
                levels_previewed: levelsPreviewed,
                stratumIds: change.updatePlotSettingsRequestPayload.strata?.map(({ stratumId }) => stratumId) ?? [],
              }
        );
        onSave();
      } else {
        trackSaveFailed(result.error);
      }
    });
  }, [
    change,
    levelsPreviewed,
    markSubmitted,
    onSave,
    settings,
    siteWideLevel,
    trackSaveFailed,
    trackSaved,
    updateSettings,
  ]);

  return (
    <ReviewDialog
      isSaving={isSaving}
      isLoading={isFetching}
      canConfirm={!!review}
      onRetry={isError ? retry : undefined}
      onConfirm={confirm}
      onClose={onClose}
    >
      {review && (
        <PlotPrecisionSummary change={change} siteWideLevel={siteWideLevel} settings={settings} review={review} />
      )}
      {(isError || saveError) && <Message body={strings.SOMETHING_WENT_WRONG} priority='critical' type='page' />}
    </ReviewDialog>
  );
};

type RecommendationReviewProps = {
  siteId: number;
  settings?: PlotSettingsResponsePayload;
  recommendation: ResolvePlotCountRecommendationRequestPayload;
  direction: 'increase' | 'decrease';
  stratumName: string;
  currentPlotCount: number;
  recommendedPlotCount: number;
  variability: number;
  onClose: () => void;
};

const readRefreshedSettings = (store: AppStore, siteId: number) => {
  const endpoint = plotSettingsApi.endpoints.getPlotSettings;
  const select = endpoint.select(siteId);
  void store.dispatch(endpoint.initiate(siteId, { forceRefetch: true, subscribe: false }));
  // The mutation can already have triggered a cache invalidation refetch.
  return new Promise<PlotSettingsResponsePayload | undefined>((resolve) => {
    const finish = () => {
      const result = select(store.getState());
      if (!result.isLoading) {
        unsubscribe();
        resolve(result.isSuccess ? result.data : undefined);
      }
    };
    const unsubscribe = store.subscribe(finish);
    finish();
  });
};

export const PlotRecommendationReview = ({
  siteId,
  settings,
  recommendation,
  direction,
  stratumName,
  currentPlotCount,
  recommendedPlotCount,
  variability,
  onClose,
}: RecommendationReviewProps) => {
  const { strings, activeLocale } = useLocalization();
  const locale = activeLocale ?? undefined;
  const snackbar = useSnackbar();
  const store = useAppStore();
  const markSubmitted = useTrackModalAbandonment('plot_settings_confirmation', true);
  const { trackSaved, trackSaveFailed } = useTrackPlotSettingsSave(siteId);
  const [accept, { isLoading }] = useAcceptPlotCountRecommendationMutation();
  const confirm = useCallback(() => {
    void accept({ id: siteId, resolvePlotCountRecommendationRequestPayload: recommendation }).then((result) => {
      if ('data' in result) {
        markSubmitted();
        if (settings) {
          void readRefreshedSettings(store, siteId).then((data) => {
            if (data) {
              trackSaved(settings, data, {
                scope: 'strata',
                source: 'recommendation',
                direction,
                observation_id: recommendation.observationId,
                stratumIds: [recommendation.stratumId],
                levels_previewed: [],
              });
            }
          });
        }
        onClose();
      } else {
        trackSaveFailed(result.error);
        snackbar.toastError();
      }
    });
  }, [
    accept,
    direction,
    markSubmitted,
    onClose,
    recommendation,
    settings,
    siteId,
    snackbar,
    store,
    trackSaveFailed,
    trackSaved,
  ]);

  return (
    <ReviewDialog isSaving={isLoading} onConfirm={confirm} onClose={onClose}>
      <Message body={strings.CHANGES_START_WITH_THE_NEXT_OBSERVATION} priority='info' type='page' />
      <TableContainer>
        <Table aria-label={strings.PLANT_MONITORING} size='small'>
          <TableHead>
            <TableRow>
              <TableCell>{strings.STRATUM}</TableCell>
              <TableCell>{strings.PLOTS_BEFORE}</TableCell>
              <TableCell>{strings.PLOTS_AFTER}</TableCell>
              <TableCell>{strings.VARIABILITY_PERCENT}</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            <TableRow>
              <TableCell component='th' scope='row'>
                {stratumName}
              </TableCell>
              <TableCell>{currentPlotCount.toLocaleString(locale)}</TableCell>
              <TableCell>{recommendedPlotCount.toLocaleString(locale)}</TableCell>
              <TableCell>
                {Math.min(200, Math.max(1, variability)).toLocaleString(locale, { maximumFractionDigits: 1 })}
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </TableContainer>
    </ReviewDialog>
  );
};

export default PlotPrecisionReview;
