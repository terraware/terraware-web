import React from 'react';

import { Box, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography } from '@mui/material';
import { Message } from '@terraware/web-components';

import { useLocalization } from 'src/providers';
import {
  PlaceablePlotCountsPreviewPayload,
  PlotSettingsPreviewResponsePayload,
  PlotSettingsResponsePayload,
} from 'src/queries/generated/plantingSites';

import { PlotPrecisionLevel, usePlotPrecisionLabels } from './StratumPlotSettingsTable';

type Props = {
  level: PlotPrecisionLevel;
  settings: PlotSettingsResponsePayload;
  review: PlotSettingsPreviewResponsePayload;
};

const PlotPrecisionReview = ({ level, settings, review }: Props) => {
  const { activeLocale, strings } = useLocalization();
  const locale = activeLocale ?? undefined;
  const labels = usePlotPrecisionLabels();
  const affected = review.strata.filter(({ stratumId, settings: previewSettings }) => {
    const existing = settings.strata.find((stratum) => stratum.stratumId === stratumId);
    return (
      existing?.settings.some(
        (setting) => setting.mode !== 'Precision Level' || setting.plotPrecisionLevel !== level
      ) ||
      previewSettings.some(
        ({ current, proposed }) =>
          current.numPermanentPlots !== proposed.numPermanentPlots ||
          current.numTemporaryPlots !== proposed.numTemporaryPlots
      )
    );
  });
  const replacesOverrides = settings.strata.some((stratum) =>
    stratum.settings.some(({ mode }) => mode === 'Custom' || mode === 'Direct')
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
      <Typography>{strings.formatString(strings.X_COLON_Y, strings.SITE_WIDE_DEFAULT, labels[level])}</Typography>
      <Message body={strings.CHANGES_START_WITH_THE_NEXT_OBSERVATION} priority='info' type='page' />
      {replacesOverrides && <Typography>{strings.THIS_REPLACES_ANY_CUSTOM_OR_DIRECT_PLOT_SETTINGS}</Typography>}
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

export default PlotPrecisionReview;
