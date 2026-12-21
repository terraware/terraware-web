import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router';

import { Box, IconButton, Tooltip, Typography } from '@mui/material';
import { skipToken } from '@reduxjs/toolkit/query';
import { Button, Icon, Message } from '@terraware/web-components';

import { useTrackEvent } from 'src/hooks/useTrackEvent';
import { MIXPANEL_EVENTS, MixpanelEventPropertyMap } from 'src/mixpanelEvents';
import { useLocalization } from 'src/providers';
import { ObservationStratumVariabilityPayload, StratumResponsePayload } from 'src/queries/generated/plantingSites';
import {
  PlotSettingsResponsePayload,
  useDismissPlotCountRecommendationMutation,
  useGetPlotSettingsQuery,
} from 'src/queries/generated/plotSettings';
import { PlotRecommendationReview } from 'src/scenes/ObservationsRouterV2/PlotSettings/PlotPrecisionReview';
import PlotSettingsDisclosure from 'src/scenes/ObservationsRouterV2/PlotSettings/PlotSettingsDisclosure';
import {
  PlotPrecisionLevel,
  usePlotPrecisionLabels,
} from 'src/scenes/ObservationsRouterV2/PlotSettings/StratumPlotSettingsTable';
import usePlotSettingsAccess from 'src/scenes/ObservationsRouterV2/PlotSettings/usePlotSettingsAccess';
import useSnackbar from 'src/utils/useSnackbar';

type RecommendationProperties = MixpanelEventPropertyMap[MIXPANEL_EVENTS.PLOT_COUNT_RECOMMENDATION_VIEWED];

const recommendationProperties = (
  siteId: number,
  stratum: StratumResponsePayload
): RecommendationProperties | undefined => {
  const snapshot = stratum.latestObservationVariability;
  if (!snapshot?.recommendation || snapshot.configuredPlotCountAtCompletion === undefined) {
    return undefined;
  }
  return {
    planting_site_id: siteId,
    stratum_id: stratum.id,
    observation_id: snapshot.observationId,
    direction: snapshot.recommendation.type === 'Increase' ? 'increase' : 'decrease',
    current_plots: snapshot.configuredPlotCountAtCompletion,
    recommended_plots: snapshot.recommendation.recommendedPlotCount,
    plots_measured: snapshot.sampledPlotCount,
    location: 'observation results',
  };
};

type BannerProps = {
  siteId: number;
  stratum: StratumResponsePayload;
  snapshot: ObservationStratumVariabilityPayload;
  settings?: PlotSettingsResponsePayload;
  analytics: RecommendationProperties;
  level?: PlotPrecisionLevel;
  canEdit: boolean;
};

const PlotRecommendationBanner = ({ siteId, stratum, snapshot, settings, analytics, level, canEdit }: BannerProps) => {
  const { strings, activeLocale } = useLocalization();
  const labels = usePlotPrecisionLabels();
  const locale = activeLocale ?? undefined;
  const snackbar = useSnackbar();
  const trackEvent = useTrackEvent();
  const [dismiss, { isLoading }] = useDismissPlotCountRecommendationMutation();
  const [reviewingObservationId, setReviewingObservationId] = useState<number>();
  const onAccept = useCallback(() => setReviewingObservationId(snapshot.observationId), [snapshot.observationId]);
  const onClose = useCallback(() => setReviewingObservationId(undefined), []);
  const onDismiss = useCallback(() => {
    void dismiss({
      id: siteId,
      resolvePlotCountRecommendationRequestPayload: { stratumId: stratum.id, observationId: snapshot.observationId },
    }).then((result) => {
      if ('data' in result) {
        trackEvent(MIXPANEL_EVENTS.PLOT_COUNT_RECOMMENDATION_DISMISSED, analytics);
      } else {
        snackbar.toastError();
      }
    });
  }, [analytics, dismiss, siteId, snapshot.observationId, snackbar, stratum.id, trackEvent]);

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

  if (!recommendation || currentPlotCount === undefined) {
    return null;
  }

  return (
    <>
      <Message
        type='page'
        priority='info'
        body={
          <>
            <Box
              sx={{
                alignItems: 'flex-start',
                display: 'flex',
                flexWrap: 'wrap',
                gap: 1,
                marginBottom: 1,
              }}
            >
              <Typography
                component='h4'
                sx={{
                  fontSize: '16px',
                  fontWeight: 600,
                  lineHeight: '24px',
                }}
              >
                {strings.PLOT_COUNT_RECOMMENDATION}
              </Typography>
              {canEdit && recommendedVariability !== undefined && (
                <Box
                  sx={{
                    alignItems: 'center',
                    display: 'flex',
                    gap: 1,
                    marginInlineStart: 'auto',
                  }}
                >
                  <Button label={strings.ACCEPT} onClick={onAccept} disabled={isLoading} size='small' />
                  <Tooltip title={strings.DISMISS}>
                    <span>
                      <IconButton aria-label={strings.DISMISS} onClick={onDismiss} disabled={isLoading} size='small'>
                        <Icon name='close' size='medium' />
                      </IconButton>
                    </span>
                  </Tooltip>
                </Box>
              )}
            </Box>
            <Typography
              sx={{
                marginBottom: 1,
              }}
            >
              {strings.formatString(
                strings.BASED_ON_YOUR_LAST_OBSERVATION_WE_RECOMMEND_CHANGING_THE_PLOT_COUNT,
                currentPlotCount.toLocaleString(locale),
                recommendation.recommendedPlotCount.toLocaleString(locale)
              )}
            </Typography>
            <PlotSettingsDisclosure label={strings.LEARN_MORE}>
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
            </PlotSettingsDisclosure>
          </>
        }
      />
      {canEdit && reviewingObservationId === snapshot.observationId && recommendedVariability !== undefined && (
        <PlotRecommendationReview
          siteId={siteId}
          settings={settings}
          recommendation={{ stratumId: stratum.id, observationId: snapshot.observationId }}
          direction={isIncrease ? 'increase' : 'decrease'}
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
  const { activeLocale, strings } = useLocalization();
  const { site, canView, canEdit } = usePlotSettingsAccess(siteId);
  const trackEvent = useTrackEvent();
  const { pathname } = useLocation();
  const viewed = useRef({ pathname, keys: new Set<string>() });
  const strata = useMemo(
    () =>
      canView
        ? (site?.strata ?? []).filter(
            ({ id, latestObservationVariability }) =>
              (stratumId === undefined || id === stratumId) &&
              latestObservationVariability?.observationId === observationId &&
              latestObservationVariability.recommendation &&
              !latestObservationVariability.recommendation.resolution
          )
        : [],
    [canView, observationId, site?.strata, stratumId]
  );
  const recommendationCount = strata.length;
  const { currentData } = useGetPlotSettingsQuery(
    stratumId !== undefined && recommendationCount > 0 ? siteId : skipToken
  );
  useEffect(() => {
    if (viewed.current.pathname !== pathname) {
      viewed.current = { pathname, keys: new Set() };
    }
    for (const stratum of strata) {
      const analytics = recommendationProperties(siteId, stratum);
      if (analytics) {
        const key = `${siteId}:${stratum.id}:${analytics.observation_id}`;
        if (!viewed.current.keys.has(key)) {
          viewed.current.keys.add(key);
          trackEvent(MIXPANEL_EVENTS.PLOT_COUNT_RECOMMENDATION_VIEWED, analytics);
        }
      }
    }
  }, [pathname, siteId, strata, trackEvent]);
  const banners = (stratumId === undefined ? [] : strata).flatMap((stratum) => {
    const snapshot = stratum.latestObservationVariability;
    const analytics = recommendationProperties(siteId, stratum);
    if (!snapshot || !analytics) {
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
        settings={currentData}
        analytics={analytics}
        level={monitoring?.mode === 'Precision Level' ? monitoring.plotPrecisionLevel : undefined}
        canEdit={canEdit}
      />
    );
  });
  const showSummary = stratumId === undefined && recommendationCount > 0;
  return showSummary || banners.length ? (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        gap: 1,
        marginBottom: 1,
        width: '100%',
      }}
    >
      {showSummary ? (
        <Message
          type='page'
          priority='info'
          title={strings
            .formatString(
              recommendationCount === 1 ? strings.X_PLOT_COUNT_RECOMMENDATION : strings.X_PLOT_COUNT_RECOMMENDATIONS,
              recommendationCount.toLocaleString(activeLocale ?? undefined)
            )
            .toString()}
          body={strings.CLICK_A_STRATUM_BELOW_TO_ACCEPT_OR_DISMISS_RECOMMENDATIONS}
        />
      ) : (
        banners
      )}
    </Box>
  ) : null;
};

export default PlotRecommendationBanners;
