import { type JSX } from 'react';

import { Box, Typography, useTheme } from '@mui/material';

import { useLocalization } from 'src/providers';
import { SpeciesTargetForSubstratum } from 'src/queries/search/speciesTargetsForSubstratum';
import { useNumberFormatter } from 'src/utils/useNumberFormatter';

type SpeciesTargetsTableProps = {
  rows: SpeciesTargetForSubstratum[];
};

const SpeciesTargetsTable = ({ rows }: SpeciesTargetsTableProps): JSX.Element | null => {
  const theme = useTheme();
  const { strings } = useLocalization();
  const { format } = useNumberFormatter();

  if (rows.length === 0) {
    return null;
  }

  return (
    <Box>
      <Typography
        color={theme.palette.TwClrTxtSecondary}
        sx={{
          fontSize: '14px',
          marginBottom: theme.spacing(1),
          textAlign: 'left',
        }}
      >
        {strings.SPECIES_WITH_TARGETS_IN_SEASON_DESCRIPTION}
      </Typography>
      <Box sx={{ border: `1px solid ${theme.palette.TwClrBrdrTertiary}`, borderRadius: '8px' }}>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: '2fr 1fr 1fr 1fr',
            gap: theme.spacing(1),
            padding: theme.spacing(1, 2),
            backgroundColor: theme.palette.TwClrBgSuccessTertiary,
            borderTopLeftRadius: '8px',
            borderTopRightRadius: '8px',
          }}
        >
          <Typography
            sx={{
              fontSize: '14px',
              fontWeight: 600,
              textAlign: 'left',
            }}
          >
            {strings.SPECIES}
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
            {strings.ALREADY_WITHDRAWN}
          </Typography>
          <Typography
            sx={{
              fontSize: '14px',
              fontWeight: 600,
              textAlign: 'right',
            }}
          >
            {strings.NOT_YET_WITHDRAWN}
          </Typography>
        </Box>
        {rows.map((row) => (
          <Box
            key={row.speciesId}
            sx={{
              display: 'grid',
              gridTemplateColumns: '2fr 1fr 1fr 1fr',
              gap: theme.spacing(1),
              padding: theme.spacing(1, 2),
              textAlign: 'left',
            }}
          >
            <Typography
              sx={{
                fontSize: '14px',
              }}
            >
              {row.scientificName}
              {row.commonName ? ` (${row.commonName})` : ''}
            </Typography>
            <Typography
              sx={{
                fontSize: '14px',
                textAlign: 'right',
              }}
            >
              {format(row.target)}
            </Typography>
            <Typography
              sx={{
                fontSize: '14px',
                textAlign: 'right',
              }}
            >
              {format(row.alreadyWithdrawn)}
            </Typography>
            <Typography
              sx={{
                fontSize: '14px',
                textAlign: 'right',
              }}
            >
              {format(row.notYetWithdrawn)}
            </Typography>
          </Box>
        ))}
      </Box>
    </Box>
  );
};

export default SpeciesTargetsTable;
