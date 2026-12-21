import React, { type JSX } from 'react';

import { Box, Typography, useTheme } from '@mui/material';

import strings from 'src/strings';

export type ProjectCheckSummaryProps = {
  projectName: string;
  countryName?: string;
  botanicalCountryName?: string;
  showLocation?: boolean;
  updates?: number;
  updatesLabel?: React.ReactNode;
  speciesChecked?: number;
};

export const suggestionsCountLabel = (suggestions: number): React.ReactNode =>
  strings.formatString(
    suggestions === 1 ? strings.SPECIES_CHECK_SUGGESTION : strings.SPECIES_CHECK_SUGGESTIONS,
    suggestions
  );

const ProjectCheckSummary = ({
  projectName,
  countryName,
  botanicalCountryName,
  showLocation = true,
  updatesLabel,
  speciesChecked,
}: ProjectCheckSummaryProps): JSX.Element => {
  const theme = useTheme();
  const showSpeciesChecked = speciesChecked !== undefined;
  const showUpdatesLine = updatesLabel !== undefined;

  return (
    <Box
      sx={{
        display: 'flex',
        justifyContent: 'space-between',
        gap: theme.spacing(2),
      }}
    >
      <Box>
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: theme.spacing(1),
            marginBottom: theme.spacing(0.5),
          }}
        >
          <Typography
            color={theme.palette.TwClrTxtSecondary}
            sx={{
              fontSize: '16px',
              fontWeight: 600,
            }}
          >
            {projectName}
          </Typography>
        </Box>
        {showLocation && (
          <Box
            sx={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: theme.spacing(2),
            }}
          >
            <Typography
              color={theme.palette.TwClrTxtSecondary}
              sx={{
                fontSize: '16px',
              }}
            >
              {strings.COUNTRY}{' '}
              <Box
                component='span'
                sx={{
                  color: theme.palette.TwClrBaseBlack,
                }}
              >
                {countryName ?? '—'}
              </Box>
            </Typography>
            <Typography
              color={theme.palette.TwClrTxtSecondary}
              sx={{
                fontSize: '16px',
              }}
            >
              {strings.BOTANICAL_COUNTRY}{' '}
              <Box
                component='span'
                sx={{
                  color: theme.palette.TwClrBaseBlack,
                }}
              >
                {botanicalCountryName ?? '—'}
              </Box>
            </Typography>
          </Box>
        )}
      </Box>
      {(showSpeciesChecked || showUpdatesLine) && (
        <Box
          sx={{
            textAlign: 'right',
            whiteSpace: 'nowrap',
          }}
        >
          {showSpeciesChecked && (
            <Typography
              color={theme.palette.TwClrBaseBlack}
              sx={{
                fontSize: '16px',
              }}
            >
              {strings.formatString(strings.SPECIES_CHECK_SPECIES_CHECKED, speciesChecked)}
            </Typography>
          )}
          {showUpdatesLine && (
            <Typography
              color={theme.palette.TwClrBaseBlack}
              sx={{
                fontSize: '16px',
                fontWeight: 500,
              }}
            >
              {updatesLabel}
            </Typography>
          )}
        </Box>
      )}
    </Box>
  );
};

export default ProjectCheckSummary;
