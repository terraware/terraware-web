import { type JSX, useMemo } from 'react';

import { Box, Typography, useTheme } from '@mui/material';

import { useLocalization } from 'src/providers';
import { PlantingDateRequestSpeciesDetail } from 'src/queries/search/plantingDateRequests';

type NurserySummaryRowProps = {
  species: PlantingDateRequestSpeciesDetail;
  ready: number;
  index: number;
};

type Coverage = 'COVERED' | 'PARTIALLY_COVERED' | 'NOT_COVERED' | 'NOT_NEEDED';

const NurserySummaryRow = ({ species, ready }: NurserySummaryRowProps): JSX.Element => {
  const theme = useTheme();
  const { strings } = useLocalization();

  const remaining = useMemo(
    () => Math.max(0, species.requestedQuantity - species.withdrawnQuantity),
    [species.requestedQuantity, species.withdrawnQuantity]
  );

  const coverage: Coverage = useMemo(() => {
    if (remaining <= 0) {
      return 'NOT_NEEDED';
    }
    if (ready === 0) {
      return 'NOT_COVERED';
    }
    return ready >= remaining ? 'COVERED' : 'PARTIALLY_COVERED';
  }, [ready, remaining]);

  const coverageColor =
    coverage === 'NOT_NEEDED'
      ? theme.palette.TwClrTxt
      : coverage === 'COVERED'
        ? theme.palette.TwClrTxtSuccess
        : coverage === 'PARTIALLY_COVERED'
          ? theme.palette.TwClrTxtWarning
          : theme.palette.TwClrTxtDanger;

  const coverageLabel =
    coverage === 'NOT_NEEDED'
      ? strings.NOT_NEEDED
      : coverage === 'COVERED'
        ? strings.COVERED
        : coverage === 'PARTIALLY_COVERED'
          ? strings.PARTIALLY_COVERED
          : strings.NOT_COVERED;

  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: '2fr 1fr 1fr 1fr',
        gap: theme.spacing(1),
        padding: theme.spacing(1, 2),
      }}
    >
      <Box>
        <Typography
          color={theme.palette.TwClrBaseBlack}
          sx={{
            fontSize: '16px',
            textAlign: 'left',
            fontWeight: 400,
          }}
        >
          {species.scientificName}
        </Typography>
        {species.commonName && (
          <Typography
            color={theme.palette.TwClrTxt}
            sx={{
              fontSize: '16px',
              textAlign: 'left',
              fontWeight: 400,
            }}
          >
            ({species.commonName})
          </Typography>
        )}
      </Box>
      <Typography
        color={theme.palette.TwClrTxt}
        sx={{
          fontSize: '16px',
          textAlign: 'right',
        }}
      >
        {ready.toLocaleString()}
      </Typography>
      <Typography
        color={theme.palette.TwClrTxt}
        sx={{
          fontSize: '16px',
          textAlign: 'right',
        }}
      >
        {remaining.toLocaleString()}
      </Typography>
      <Typography
        color={coverageColor}
        sx={{
          fontSize: '16px',
          textAlign: 'right',
          fontWeight: coverage === 'NOT_NEEDED' ? 400 : 600,
        }}
      >
        {coverageLabel}
      </Typography>
    </Box>
  );
};

export default NurserySummaryRow;
