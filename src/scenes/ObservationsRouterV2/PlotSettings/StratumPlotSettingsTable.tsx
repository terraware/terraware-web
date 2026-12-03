import React from 'react';

import { Table, TableBody, TableCell, TableContainer, TableHead, TableRow, useTheme } from '@mui/material';
import { Badge } from '@terraware/web-components';

import { useLocalization } from 'src/providers';
import { PlotSettingsResponsePayload, StratumPlotSettingsPayload } from 'src/queries/generated/plantingSites';

export type PlotPrecisionLevel = PlotSettingsResponsePayload['defaultPlotPrecisionLevel'];

export const usePlotPrecisionLabels = (): Record<PlotPrecisionLevel, string> => {
  const { strings } = useLocalization();
  return {
    'Very Low': strings.VERY_LOW,
    Low: strings.LOW,
    Medium: strings.MEDIUM,
    High: strings.HIGH,
    'Very High': strings.VERY_HIGH,
  };
};

export const PlotPrecisionChip = ({ level }: { level: PlotPrecisionLevel }) => {
  const labels = usePlotPrecisionLabels();
  return <PrecisionBadge label={labels[level]} />;
};

const PrecisionBadge = ({ label }: { label: string }) => {
  const { palette } = useTheme();
  return <Badge label={label} backgroundColor={palette.TwClrBgInfoTertiary} borderColor={palette.TwClrBrdrInfo} />;
};

const StratumPlotSettingsRow = ({ stratum }: { stratum: StratumPlotSettingsPayload }) => {
  const { activeLocale, strings } = useLocalization();
  const setting = stratum.settings.find(({ observationType }) => observationType === 'Monitoring');
  let precision: React.ReactNode = '–';
  if (setting?.mode === 'Precision Level') {
    if (setting.plotPrecisionLevel) {
      precision = <PlotPrecisionChip level={setting.plotPrecisionLevel} />;
    }
  } else if (setting) {
    precision = <PrecisionBadge label={setting.mode === 'Custom' ? strings.CUSTOM : strings.DIRECT} />;
  }

  return (
    <TableRow>
      <TableCell component='th' scope='row'>
        {stratum.name}
      </TableCell>
      <TableCell>{precision}</TableCell>
      <TableCell>
        {setting
          ? (setting.numPermanentPlots + setting.numTemporaryPlots).toLocaleString(activeLocale ?? undefined)
          : '–'}
      </TableCell>
    </TableRow>
  );
};

const StratumPlotSettingsTable = ({ strata }: { strata: StratumPlotSettingsPayload[] }) => {
  const { strings } = useLocalization();
  return (
    <TableContainer>
      <Table
        sx={{
          '& .MuiTableCell-root': {
            borderColor: 'TwClrBrdrTertiary',
            color: 'TwClrTxt',
            fontSize: '16px',
            fontWeight: 500,
            lineHeight: '24px',
            paddingInline: '10px',
          },
          '& .MuiTableCell-head': { paddingBlock: '10px' },
          '& .MuiTableCell-body': { paddingBlock: '24px' },
        }}
      >
        <TableHead>
          <TableRow>
            <TableCell sx={{ width: '23%' }}>{strings.STRATUM}</TableCell>
            <TableCell sx={{ width: '23%' }}>{strings.PRECISION}</TableCell>
            <TableCell>{strings.PLOTS}</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {strata.map((stratum) => (
            <StratumPlotSettingsRow key={stratum.stratumId} stratum={stratum} />
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
};

export default StratumPlotSettingsTable;
