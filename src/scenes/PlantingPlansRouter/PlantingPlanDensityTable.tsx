import { type JSX, useState } from 'react';

import { Box, IconButton, Typography, useTheme } from '@mui/material';
import { Icon } from '@terraware/web-components';

import TextField from 'src/components/common/Textfield/Textfield';
import { PlantingSitePayload, StratumResponsePayload } from 'src/queries/generated/plantingSites';
import strings from 'src/strings';
import { useNumberFormatter } from 'src/utils/useNumberFormatter';

import PlantingPlanPlantsChip from './PlantingPlanPlantsChip';
import {
  DensityType,
  plantsForArea,
  siteDensity,
  siteGoalPlants,
  stratumDensity,
  stratumPlants,
} from './plantingPlanGoals';

const PLACEHOLDER = '-';
const GRID_COLUMNS = 'minmax(0, 1fr) 150px 90px';
const GRID_MIN_WIDTH = 480;

export type CommitStratumDensity = (
  stratumId: number,
  densityType: DensityType,
  value: number | undefined
) => Promise<void>;

export type PlantingPlanDensityTableProps = {
  plantingSite: PlantingSitePayload;
  densityType: DensityType;
  title: string;
  onCommitDensity: CommitStratumDensity;
  canEdit: boolean;
};

const PlantingPlanDensityTable = ({
  plantingSite,
  densityType,
  title,
  onCommitDensity,
  canEdit,
}: PlantingPlanDensityTableProps): JSX.Element => {
  const theme = useTheme();
  const numberFormatter = useNumberFormatter();
  const strata = plantingSite.strata ?? [];

  const totalPlants = siteGoalPlants(plantingSite, densityType) ?? 0;

  const cellText = (value: string, options?: { bold?: boolean; secondary?: boolean; align?: 'left' | 'right' }) => (
    <Typography
      color={options?.secondary ? theme.palette.TwClrTxtSecondary : theme.palette.TwClrTxt}
      sx={{
        fontSize: '16px',
        fontWeight: options?.bold ? 600 : 500,
        textAlign: options?.align ?? 'left',
      }}
    >
      {value}
    </Typography>
  );

  const areaLabel = (areaHa: number) =>
    strings.formatString(strings.X_HA, numberFormatter.format(areaHa, { decimals: 1 })).toString();

  const perHaLabel = (density: number | undefined) =>
    density === undefined
      ? PLACEHOLDER
      : strings.formatString(strings.X_PER_HA, numberFormatter.format(density)).toString();

  const plantsLabel = (plants: number | undefined) =>
    plants === undefined ? PLACEHOLDER : numberFormatter.format(plants);

  return (
    <Box>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: theme.spacing(1),
          marginBottom: theme.spacing(1),
        }}
      >
        <Icon name='iconMyLocation' size='medium' fillColor={theme.palette.TwClrIcnSecondary} />
        <Typography
          color={theme.palette.TwClrBaseBlack}
          sx={{
            fontSize: '16px',
            fontWeight: 600,
            flex: 1,
          }}
        >
          {title}
        </Typography>
        <PlantingPlanPlantsChip plants={totalPlants} />
      </Box>

      <Box sx={{ overflowX: 'auto' }}>
        <Box sx={{ border: `1px solid ${theme.palette.TwClrBrdrTertiary}`, minWidth: `${GRID_MIN_WIDTH}px` }}>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: GRID_COLUMNS,
              gap: theme.spacing(2),
              padding: theme.spacing(1, 2),
              borderBottom: `1px solid ${theme.palette.TwClrBrdrTertiary}`,
            }}
          >
            {cellText(strings.STRATA, { secondary: true })}
            {cellText(strings.DENSITY, { secondary: true, align: 'right' })}
            {cellText(strings.PLANTS, { secondary: true, align: 'right' })}
          </Box>

          {strata.map((stratum) => (
            <StratumRow
              key={stratum.id}
              stratum={stratum}
              densityType={densityType}
              areaLabel={areaLabel}
              perHaLabel={perHaLabel}
              plantsLabel={plantsLabel}
              onCommitDensity={onCommitDensity}
              canEdit={canEdit}
            />
          ))}

          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: GRID_COLUMNS,
              gap: theme.spacing(2),
              alignItems: 'center',
              backgroundColor: theme.palette.TwClrBgSecondary,
              padding: theme.spacing(1.5, 2),
            }}
          >
            <Box
              sx={{
                display: 'flex',
                alignItems: 'baseline',
                gap: theme.spacing(1),
                minWidth: 0,
              }}
            >
              {cellText(strings.SITE, { secondary: true })}
              {plantingSite.areaHa !== undefined && cellText(areaLabel(plantingSite.areaHa), { secondary: true })}
            </Box>
            {cellText(perHaLabel(siteDensity(plantingSite, densityType)), { secondary: true, align: 'right' })}
            {cellText(plantsLabel(siteGoalPlants(plantingSite, densityType)), { bold: true, align: 'right' })}
          </Box>
        </Box>
      </Box>
    </Box>
  );
};

type StratumRowProps = {
  stratum: StratumResponsePayload;
  densityType: DensityType;
  areaLabel: (areaHa: number) => string;
  perHaLabel: (density: number | undefined) => string;
  plantsLabel: (plants: number | undefined) => string;
  onCommitDensity: CommitStratumDensity;
  canEdit: boolean;
};

const StratumRow = ({
  stratum,
  densityType,
  areaLabel,
  perHaLabel,
  plantsLabel,
  onCommitDensity,
  canEdit,
}: StratumRowProps): JSX.Element => {
  const theme = useTheme();
  const [expanded, setExpanded] = useState(false);

  const density = stratumDensity(stratum, densityType);

  return (
    <>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: GRID_COLUMNS,
          gap: theme.spacing(2),
          alignItems: 'center',
          padding: theme.spacing(2, 2, 2, 0.5),
        }}
      >
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: '5px',
            minWidth: 0,
          }}
        >
          <IconButton onClick={() => setExpanded((current) => !current)} size='small'>
            <Icon name={expanded ? 'caretUp' : 'caretDown'} />
          </IconButton>
          <Typography
            color={theme.palette.TwClrTxt}
            sx={{
              fontSize: '16px',
              fontWeight: 500,
              paddingLeft: theme.spacing(2),
            }}
          >
            {stratum.name}
          </Typography>
          <Typography
            color={theme.palette.TwClrTxt}
            sx={{
              fontSize: '14px',
              fontWeight: 400,
              marginLeft: theme.spacing(1),
              paddingRight: '11px',
            }}
          >
            {areaLabel(stratum.areaHa)}
          </Typography>
        </Box>
        <StratumDensityEditor
          stratum={stratum}
          densityType={densityType}
          onCommitDensity={onCommitDensity}
          canEdit={canEdit}
        />
        <Typography
          color={theme.palette.TwClrBaseBlack}
          sx={{
            fontSize: '16px',
            fontWeight: 600,
            textAlign: 'right',
          }}
        >
          {plantsLabel(stratumPlants(stratum, densityType))}
        </Typography>
      </Box>

      {expanded &&
        stratum.substrata.map((substratum) => (
          <Box
            key={substratum.id}
            sx={{
              display: 'grid',
              gridTemplateColumns: GRID_COLUMNS,
              gap: theme.spacing(2),
              alignItems: 'center',
              backgroundColor: theme.palette.TwClrBgSecondary,
              padding: theme.spacing(2),
            }}
          >
            <Box
              sx={{
                display: 'flex',
                alignItems: 'baseline',
                gap: theme.spacing(1),
                minWidth: 0,
              }}
            >
              <Typography
                color={theme.palette.TwClrTxt}
                sx={{
                  fontSize: '16px',
                }}
              >
                {substratum.name}
              </Typography>
              <Typography
                color={theme.palette.TwClrTxt}
                sx={{
                  fontSize: '14px',
                }}
              >
                {areaLabel(substratum.areaHa)}
              </Typography>
            </Box>
            <Typography
              color={theme.palette.TwClrTxtSecondary}
              sx={{
                fontSize: '16px',
                textAlign: 'right',
              }}
            >
              {perHaLabel(density)}
            </Typography>
            <Typography
              color={theme.palette.TwClrTxt}
              sx={{
                fontSize: '16px',
                fontWeight: 600,
                textAlign: 'right',
              }}
            >
              {plantsLabel(plantsForArea(substratum.areaHa, density))}
            </Typography>
          </Box>
        ))}
    </>
  );
};

type StratumDensityEditorProps = {
  stratum: StratumResponsePayload;
  densityType: DensityType;
  onCommitDensity: CommitStratumDensity;
  canEdit: boolean;
};

const StratumDensityEditor = ({
  stratum,
  densityType,
  onCommitDensity,
  canEdit,
}: StratumDensityEditorProps): JSX.Element => {
  const theme = useTheme();
  const numberFormatter = useNumberFormatter();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const density = stratumDensity(stratum, densityType);

  const save = async (value: number | undefined) => {
    setEditing(false);
    setError('');
    setBusy(true);
    await onCommitDensity(stratum.id, densityType, value);
    setBusy(false);
  };

  const commit = async () => {
    const trimmed = draft.trim();

    if (trimmed === '') {
      setError('');
      if (densityType === 'target' && density !== undefined) {
        await save(undefined);
      } else {
        setEditing(false);
      }
      return;
    }

    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setError(strings.PLANTING_DENSITY_MUST_BE_POSITIVE);
      return;
    }

    if (parsed === density) {
      setEditing(false);
      setError('');
      return;
    }

    await save(parsed);
  };

  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'flex-end',
        gap: theme.spacing(0.5),
      }}
    >
      {editing ? (
        <TextField
          id={`density-${densityType}-${stratum.id}`}
          type='number'
          label=''
          value={draft}
          onChange={(next) => {
            setDraft(String(next ?? ''));
            if (error) {
              setError('');
            }
          }}
          onBlur={() => void commit()}
          onKeyDown={(key: string) => {
            if (key === 'Enter' && document.activeElement instanceof HTMLElement) {
              document.activeElement.blur();
            }
          }}
          min={0}
          errorText={error || undefined}
          autoFocus
          disabled={busy}
          sx={{ width: '72px' }}
        />
      ) : (
        <>
          <Typography
            color={theme.palette.TwClrBaseBlack}
            sx={{
              fontSize: '16px',
            }}
          >
            {density === undefined ? PLACEHOLDER : numberFormatter.format(density)}
          </Typography>
          {canEdit && (
            <IconButton
              onClick={() => {
                setDraft(density === undefined ? '' : String(density));
                setEditing(true);
              }}
              size='small'
              disabled={busy}
            >
              <Icon name={'iconEdit'} />
            </IconButton>
          )}
        </>
      )}
      <Typography
        color={theme.palette.TwClrTxt}
        sx={{
          fontSize: '14px',
        }}
      >
        {strings.formatString(strings.X_PER_HA, '').toString().trim()}
      </Typography>
    </Box>
  );
};

export default PlantingPlanDensityTable;
