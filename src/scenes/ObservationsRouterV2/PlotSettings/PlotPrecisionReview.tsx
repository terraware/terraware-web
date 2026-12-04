import React, { useCallback } from 'react';

import { Box, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography } from '@mui/material';
import { Button, DialogBox, Message } from '@terraware/web-components';

import { useLocalization } from 'src/providers';
import {
  PlaceablePlotCountsPreviewPayload,
  PlotSettingsPreviewResponsePayload,
  PlotSettingsResponsePayload,
  PreviewPlotSettingsApiArg,
  usePreviewPlotSettingsQuery,
  useUpdatePlotSettingsMutation,
} from 'src/queries/generated/plotSettings';

import PlotPlacementWarning from './PlotPlacementWarning';
import { PlotPrecisionLevel, usePlotPrecisionLabels } from './StratumPlotSettingsTable';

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
        <Box fontWeight={600}>{total.toLocaleString(locale)}</Box>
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
    <Box display='flex' flexDirection='column' gap={2}>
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

type Props = Omit<SummaryProps, 'review'> & {
  onClose: () => void;
  onSave: () => void;
};

const PlotPrecisionReview = ({ change, siteWideLevel, settings, onClose, onSave }: Props) => {
  const { strings } = useLocalization();
  const { currentData: review, isError, isFetching, refetch } = usePreviewPlotSettingsQuery(change);
  const [updateSettings, { isLoading: isSaving, isError: saveError }] = useUpdatePlotSettingsMutation();
  const retry = useCallback(() => {
    void refetch();
  }, [refetch]);
  const confirm = useCallback(() => {
    void updateSettings(change).then((result) => {
      if ('data' in result) {
        onSave();
      }
    });
  }, [change, onSave, updateSettings]);

  return (
    <DialogBox
      onClose={isSaving ? undefined : onClose}
      open
      scrolled
      size='large'
      title={strings.REVIEW_PRECISION_CHANGES}
      middleButtons={[
        <Button key='back' label={strings.BACK} onClick={onClose} priority='secondary' disabled={isSaving} />,
        isError ? (
          <Button key='retry' label={strings.RETRY} onClick={retry} />
        ) : (
          <Button
            key='confirm'
            label={strings.CONFIRM}
            onClick={confirm}
            disabled={!review || isFetching || isSaving}
          />
        ),
      ]}
    >
      {review && (
        <PlotPrecisionSummary change={change} siteWideLevel={siteWideLevel} settings={settings} review={review} />
      )}
      {(isError || saveError) && <Message body={strings.SOMETHING_WENT_WRONG} priority='critical' type='page' />}
      {(isFetching || isSaving) && <Typography role='status'>{strings.LOADING}</Typography>}
    </DialogBox>
  );
};

export default PlotPrecisionReview;
