import { type JSX, useEffect, useMemo } from 'react';

import { Box, Drawer, IconButton, Typography, useTheme } from '@mui/material';
import { Button, Icon } from '@terraware/web-components';

import { useOrganizationSpecies } from 'src/hooks/useOrganizationSpecies';
import { useLocalization } from 'src/providers';
import { useLazyGetPlantingSeasonSpeciesSummaryQuery } from 'src/queries/search/plantingSeasons';
import { useNumberFormatter } from 'src/utils/useNumberFormatter';

type SpeciesSummaryDrawerProps = {
  open: boolean;
  onClose: () => void;
  plantingSeasonId: number;
};

type DisplayRow = {
  speciesId: number;
  scientificName: string;
  commonName?: string;
  target: number;
  availableToSchedule: number;
  withdrawn: number;
  leftToPlant: number;
};

const SpeciesSummaryDrawer = ({ open, onClose, plantingSeasonId }: SpeciesSummaryDrawerProps): JSX.Element => {
  const theme = useTheme();
  const { strings } = useLocalization();
  const { format } = useNumberFormatter();
  const { findSpeciesById } = useOrganizationSpecies();
  const [getSummary, { data: summaryRows }] = useLazyGetPlantingSeasonSpeciesSummaryQuery();

  useEffect(() => {
    if (open) {
      void getSummary(plantingSeasonId, true);
    }
  }, [open, plantingSeasonId, getSummary]);

  const rows = useMemo<DisplayRow[]>(() => {
    return (summaryRows ?? [])
      .map((row) => {
        const speciesInfo = findSpeciesById(row.speciesId);
        return {
          speciesId: row.speciesId,
          scientificName: speciesInfo?.scientificName ?? row.scientificName ?? `#${row.speciesId}`,
          commonName: speciesInfo?.commonName ?? row.commonName,
          target: row.target,
          availableToSchedule: row.availableToSchedule,
          withdrawn: row.withdrawn,
          leftToPlant: row.leftToPlant,
        };
      })
      .sort((a, b) => a.scientificName.localeCompare(b.scientificName));
  }, [summaryRows, findSpeciesById]);

  const totals = useMemo(
    () =>
      rows.reduce(
        (acc, r) => ({
          target: acc.target + r.target,
          availableToSchedule: acc.availableToSchedule + r.availableToSchedule,
          withdrawn: acc.withdrawn + r.withdrawn,
          leftToPlant: acc.leftToPlant + r.leftToPlant,
        }),
        { target: 0, availableToSchedule: 0, withdrawn: 0, leftToPlant: 0 }
      ),
    [rows]
  );

  return (
    <Drawer
      anchor='right'
      open={open}
      onClose={onClose}
      slotProps={{
        paper: {
          sx: {
            width: { xs: '100%', sm: '640px' },
            maxWidth: '100vw',
            display: 'flex',
            flexDirection: 'column',
          },
        },
      }}
    >
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: theme.spacing(2, 3),
        }}
      >
        <Typography
          sx={{
            fontSize: '20px',
            fontWeight: 600,
          }}
        >
          {strings.SPECIES_SUMMARY}
        </Typography>
        <IconButton onClick={onClose} size='small' aria-label='close'>
          <Icon name='close' size='medium' fillColor={theme.palette.TwClrIcnSecondary} />
        </IconButton>
      </Box>

      <Box
        sx={{
          flex: 1,
          overflow: 'auto',
          padding: theme.spacing(2, 3),
        }}
      >
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: '2fr 1fr 1fr 1fr 1fr',
            gap: theme.spacing(1),
            padding: theme.spacing(1, 0),
            borderBottom: `2px solid ${theme.palette.TwClrBrdrSecondary}`,
          }}
        >
          <Typography
            sx={{
              fontSize: '14px',
              fontWeight: 600,
            }}
          >
            {`${strings.SPECIES} (${rows.length})`}
          </Typography>
          <Typography
            sx={{
              fontSize: '14px',
              fontWeight: 600,
              textAlign: 'right',
            }}
          >
            {strings.TARGET}
          </Typography>
          <Typography
            sx={{
              fontSize: '14px',
              fontWeight: 600,
              textAlign: 'right',
            }}
          >
            {strings.AVAILABLE_TO_SCHEDULE}
          </Typography>
          <Typography
            sx={{
              fontSize: '14px',
              fontWeight: 600,
              textAlign: 'right',
            }}
          >
            {strings.WITHDRAWN}
          </Typography>
          <Typography
            sx={{
              fontSize: '14px',
              fontWeight: 600,
              textAlign: 'right',
            }}
          >
            {strings.LEFT_TO_PLANT}
          </Typography>
        </Box>

        {rows.map((row, index) => (
          <Box
            key={row.speciesId}
            sx={{
              display: 'grid',
              gridTemplateColumns: '2fr 1fr 1fr 1fr 1fr',
              gap: theme.spacing(1),
              alignItems: 'center',
              padding: theme.spacing(1.5, 0),
              backgroundColor: index % 2 === 0 ? theme.palette.TwClrBgSecondary : 'transparent',
              paddingLeft: theme.spacing(1),
              paddingRight: theme.spacing(1),
            }}
          >
            <Box>
              <Typography
                sx={{
                  fontSize: '16px',
                  fontWeight: 400,
                }}
              >
                {row.scientificName}
              </Typography>
              {row.commonName && (
                <Typography
                  color={theme.palette.TwClrTxtSecondary}
                  sx={{
                    fontSize: '14px',
                  }}
                >
                  {row.commonName}
                </Typography>
              )}
            </Box>
            <Typography
              sx={{
                fontSize: '16px',
                textAlign: 'right',
              }}
            >
              {format(row.target)}
            </Typography>
            <Typography
              sx={{
                fontSize: '16px',
                textAlign: 'right',
              }}
            >
              {format(row.availableToSchedule)}
            </Typography>
            <Typography
              sx={{
                fontSize: '16px',
                textAlign: 'right',
              }}
            >
              {format(row.withdrawn)}
            </Typography>
            <Typography
              sx={{
                fontSize: '16px',
                textAlign: 'right',
              }}
            >
              {format(row.leftToPlant)}
            </Typography>
          </Box>
        ))}

        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: '2fr 1fr 1fr 1fr 1fr',
            gap: theme.spacing(1),
            padding: theme.spacing(1.5, 1),
            backgroundColor: rows.length % 2 === 0 ? theme.palette.TwClrBgSecondary : 'transparent',
          }}
        >
          <Typography
            sx={{
              fontSize: '16px',
              fontWeight: 600,
            }}
          >
            {strings.TOTALS}
          </Typography>
          <Typography
            sx={{
              fontSize: '16px',
              fontWeight: 600,
              textAlign: 'right',
            }}
          >
            {format(totals.target)}
          </Typography>
          <Typography
            sx={{
              fontSize: '16px',
              fontWeight: 600,
              textAlign: 'right',
            }}
          >
            {format(totals.availableToSchedule)}
          </Typography>
          <Typography
            sx={{
              fontSize: '16px',
              fontWeight: 600,
              textAlign: 'right',
            }}
          >
            {format(totals.withdrawn)}
          </Typography>
          <Typography
            sx={{
              fontSize: '16px',
              fontWeight: 600,
              textAlign: 'right',
            }}
          >
            {format(totals.leftToPlant)}
          </Typography>
        </Box>
      </Box>

      <Box
        sx={{
          display: 'flex',
          justifyContent: 'left',
          padding: theme.spacing(2, 3),
        }}
      >
        <Button label={strings.CLOSE} onClick={onClose} priority='secondary' type='passive' />
      </Box>
    </Drawer>
  );
};

export default SpeciesSummaryDrawer;
