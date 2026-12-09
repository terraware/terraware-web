import React, { useCallback, useState } from 'react';

import { Box, Typography } from '@mui/material';
import { skipToken } from '@reduxjs/toolkit/query';
import { Button, Message } from '@terraware/web-components';

import { useLocalization } from 'src/providers';
import { ObservationStratumVariabilityPayload, StratumResponsePayload } from 'src/queries/generated/plantingSites';
import { useDismissPlotCountRecommendationMutation, useGetPlotSettingsQuery } from 'src/queries/generated/plotSettings';
import { PlotRecommendationReview } from 'src/scenes/ObservationsRouterV2/PlotSettings/PlotPrecisionReview';
import {
  PlotPrecisionLevel,
  usePlotPrecisionLabels,
} from 'src/scenes/ObservationsRouterV2/PlotSettings/StratumPlotSettingsTable';
import usePlotSettingsAccess from 'src/scenes/ObservationsRouterV2/PlotSettings/usePlotSettingsAccess';
import useSnackbar from 'src/utils/useSnackbar';

type BannerProps = {
  siteId: number;
  stratum: StratumResponsePayload;
  snapshot: ObservationStratumVariabilityPayload;
  level?: PlotPrecisionLevel;
  canEdit: boolean;
};

const PlotRecommendationBanner = ({ siteId, stratum, snapshot, level, canEdit }: BannerProps) => {
  const { strings, activeLocale } = useLocalization();
  const labels = usePlotPrecisionLabels();
  const locale = activeLocale ?? undefined;
  const snackbar = useSnackbar();
  const [dismiss, { isLoading }] = useDismissPlotCountRecommendationMutation();
  const [reviewingObservationId, setReviewingObservationId] = useState<number>();
  const onAccept = useCallback(() => setReviewingObservationId(snapshot.observationId), [snapshot.observationId]);
  const onClose = useCallback(() => setReviewingObservationId(undefined), []);
  const onDismiss = useCallback(() => {
    void dismiss({
      id: siteId,
      resolvePlotCountRecommendationRequestPayload: { stratumId: stratum.id, observationId: snapshot.observationId },
    })
      .unwrap()
      .catch(() => snackbar.toastError());
  }, [dismiss, siteId, snapshot.observationId, snackbar, stratum.id]);

  const { measuredVariability, plausibleVariabilityRange, estimatedPlotCountRange, recommendation } = snapshot;
  const currentPlotCount = snapshot.configuredPlotCountAtCompletion;
  const sampleCount = snapshot.sampledPlotCount.toLocaleString(locale);
  const percent = (value: number) => value.toLocaleString(locale, { maximumFractionDigits: 1 });
  const variability =
    measuredVariability !== undefined && plausibleVariabilityRange
      ? [percent(measuredVariability), percent(plausibleVariabilityRange.low), percent(plausibleVariabilityRange.high)]
      : undefined;
  const isIncrease = recommendation?.type === 'Increase';
  const recommendedVariability = isIncrease ? measuredVariability : plausibleVariabilityRange?.high;
  const precisionLabel = level ? labels[level] : '';
  const recommendationCopy =
    recommendation && variability && estimatedPlotCountRange && currentPlotCount !== undefined
      ? isIncrease
        ? strings.formatString(
            precisionLabel
              ? strings.X_IS_MORE_VARIABLE_THAN_WE_ASSUMED
              : strings.X_IS_MORE_VARIABLE_AT_CURRENT_PRECISION,
            stratum.name,
            ...variability,
            estimatedPlotCountRange.low.toLocaleString(locale),
            estimatedPlotCountRange.high.toLocaleString(locale),
            estimatedPlotCountRange.best.toLocaleString(locale),
            currentPlotCount.toLocaleString(locale),
            precisionLabel
          )
        : strings.formatString(
            precisionLabel
              ? strings.X_IS_LESS_VARIABLE_THAN_WE_ASSUMED
              : strings.X_IS_LESS_VARIABLE_AT_CURRENT_PRECISION,
            stratum.name,
            ...variability,
            recommendation.recommendedPlotCount.toLocaleString(locale),
            currentPlotCount.toLocaleString(locale),
            precisionLabel
          )
      : undefined;

  return (
    <>
      <Message
        type='page'
        priority='info'
        title={stratum.name}
        body={
          <>
            {variability && (
              <Typography>
                {strings.formatString(
                  strings.MEASURED_VARIABILITY_X_LIKELY_Y_TO_Z_FROM_N_PLOTS,
                  ...variability,
                  sampleCount
                )}
              </Typography>
            )}
            {snapshot.hasSmallSample && (
              <Typography>
                {strings.formatString(strings.WITH_ONLY_X_PLOTS_MEASURED, sampleCount, stratum.name)}
              </Typography>
            )}
            {recommendationCopy && <Typography>{recommendationCopy}</Typography>}
            {recommendationCopy && !isIncrease && estimatedPlotCountRange && (
              <Typography>
                {strings.formatString(
                  strings.LIKELY_NEEDS_X_TO_Y_PLOTS_BEST_ESTIMATE_Z,
                  estimatedPlotCountRange.low.toLocaleString(locale),
                  estimatedPlotCountRange.high.toLocaleString(locale),
                  estimatedPlotCountRange.best.toLocaleString(locale)
                )}
              </Typography>
            )}
          </>
        }
        pageButtons={
          recommendationCopy && canEdit
            ? [
                <Button key='accept' label={strings.ACCEPT} onClick={onAccept} disabled={isLoading} size='small' />,
                <Button
                  key='dismiss'
                  label={strings.DISMISS}
                  onClick={onDismiss}
                  disabled={isLoading}
                  priority='secondary'
                />,
              ]
            : undefined
        }
      />
      {canEdit &&
        reviewingObservationId === snapshot.observationId &&
        recommendation &&
        currentPlotCount !== undefined &&
        recommendedVariability !== undefined && (
          <PlotRecommendationReview
            siteId={siteId}
            recommendation={{ stratumId: stratum.id, observationId: snapshot.observationId }}
            stratumName={stratum.name}
            currentPlotCount={currentPlotCount}
            recommendedPlotCount={recommendation.recommendedPlotCount}
            variability={recommendedVariability}
            onClose={onClose}
          />
        )}
    </>
  );
};

const PlotRecommendationBanners = ({
  siteId,
  observationId,
  stratumId,
}: {
  siteId: number;
  observationId: number;
  stratumId?: number;
}) => {
  const { site, canView, canEdit } = usePlotSettingsAccess(siteId);
  const strata = canView
    ? (site?.strata ?? []).filter(
        ({ id, latestObservationVariability }) =>
          (stratumId === undefined || id === stratumId) && latestObservationVariability?.observationId === observationId
      )
    : [];
  const hasRecommendation = strata.some(
    ({ latestObservationVariability }) => latestObservationVariability?.recommendation
  );
  const { currentData } = useGetPlotSettingsQuery(hasRecommendation ? siteId : skipToken);
  const banners = strata.flatMap((stratum) => {
    const snapshot = stratum.latestObservationVariability;
    if (!snapshot || (snapshot.measuredVariability === undefined && !snapshot.hasSmallSample)) {
      return [];
    }
    const monitoring = currentData?.strata
      .find((stratumSettings) => stratumSettings.stratumId === stratum.id)
      ?.settings.find(({ observationType }) => observationType === 'Monitoring');
    return (
      <PlotRecommendationBanner
        key={stratum.id}
        siteId={siteId}
        stratum={stratum}
        snapshot={snapshot}
        level={monitoring?.mode === 'Precision Level' ? monitoring.plotPrecisionLevel : undefined}
        canEdit={canEdit}
      />
    );
  });
  return banners.length ? (
    <Box display='flex' flexDirection='column' gap={1} marginBottom={1} width='100%'>
      {banners}
    </Box>
  ) : null;
};

export default PlotRecommendationBanners;
