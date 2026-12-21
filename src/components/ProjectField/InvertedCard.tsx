import { Box, Grid, Typography, useTheme } from '@mui/material';

import { ProjectFieldProps, ProjectFieldValue } from '.';
import GridEntryWrapper from './GridEntryWrapper';

type InvertedCardProps = {
  rightLabel?: string;
} & ProjectFieldProps;

const InvertedCard = ({ label, md, value, backgroundColor, units, rightLabel }: InvertedCardProps) => {
  const theme = useTheme();

  return (
    <GridEntryWrapper md={md || 4} sx={{ marginBottom: 0 }}>
      <Box
        sx={{
          borderRadius: theme.spacing(1),
          textAlign: 'left',
          margin: `0 ${theme.spacing(1)}`,
          padding: `${theme.spacing(2, 2)}`,
          backgroundColor,
        }}
      >
        <Grid
          container
          sx={{
            alignContent: 'left',
          }}
        >
          <Grid size={rightLabel ? 6 : 12}>
            <ProjectFieldValue value={value} units={units} />
            <Typography
              sx={{
                fontSize: '16px',
                lineHeight: '24px',
                fontWeight: 600,
                marginTop: theme.spacing(1),
              }}
            >
              {label}
            </Typography>
          </Grid>
          {rightLabel && (
            <Grid
              size={6}
              sx={{
                display: 'flex',
                alignItems: 'flex-end',
                justifyContent: 'flex-end',
              }}
            >
              <Typography
                color={theme.palette.TwClrTxtSecondary}
                sx={{
                  fontSize: '16px',
                  lineHeight: '24px',
                  fontWeight: 400,
                }}
              >
                {rightLabel}
              </Typography>
            </Grid>
          )}
        </Grid>
      </Box>
    </GridEntryWrapper>
  );
};

export default InvertedCard;
