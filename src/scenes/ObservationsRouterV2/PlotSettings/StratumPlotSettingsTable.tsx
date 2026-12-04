import React, { useCallback } from 'react';

import { Table, TableBody, TableCell, TableContainer, TableHead, TableRow, useTheme } from '@mui/material';
import { Badge, Button } from '@terraware/web-components';

import { useLocalization } from 'src/providers';
import { PlotSettingsResponsePayload, StratumPlotSettingsPayload } from 'src/queries/generated/plotSettings';

import type { PlotPrecisionSelection } from './PlotPrecisionDialog';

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

type RowProps = {
  stratum: StratumPlotSettingsPayload;
  draft?: PlotPrecisionSelection;
  onEdit?: (stratumId: number) => void;
  siteDefault?: PlotPrecisionLevel;
};

const StratumPlotSettingsRow = ({ stratum, draft, onEdit, siteDefault }: RowProps) => {
  const { activeLocale, strings } = useLocalization();
  const saved = stratum.settings.find(({ observationType }) => observationType === 'Monitoring');
  const setting = draft?.setting ?? saved;
  const plotCount = draft?.plotCount ?? (saved && saved.numPermanentPlots + saved.numTemporaryPlots);
  const edit = useCallback(() => onEdit?.(stratum.stratumId), [onEdit, stratum.stratumId]);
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
      <TableCell>{plotCount?.toLocaleString(activeLocale ?? undefined) ?? '–'}</TableCell>
      {(onEdit || siteDefault) && (
        <TableCell align='right'>
          {onEdit ? (
            <Button icon='iconEdit' label={strings.EDIT_PRECISION} onClick={edit} priority='secondary' />
          ) : (
            setting?.mode === 'Precision Level' &&
            setting.plotPrecisionLevel === siteDefault &&
            strings.SITE_HYPHEN_WIDE_DEFAULT
          )}
        </TableCell>
      )}
    </TableRow>
  );
};

type Props = {
  strata: StratumPlotSettingsPayload[];
  drafts?: Record<number, PlotPrecisionSelection>;
  onEdit?: RowProps['onEdit'];
  siteDefault?: PlotPrecisionLevel;
};

const StratumPlotSettingsTable = ({ strata, drafts, onEdit, siteDefault }: Props) => {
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
            {(onEdit || siteDefault) && <TableCell />}
          </TableRow>
        </TableHead>
        <TableBody>
          {strata.map((stratum) => (
            <StratumPlotSettingsRow
              key={stratum.stratumId}
              stratum={stratum}
              draft={drafts?.[stratum.stratumId]}
              onEdit={onEdit}
              siteDefault={siteDefault}
            />
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
};

export default StratumPlotSettingsTable;
