import { Fragment, type JSX } from 'react';

import { Box, Grid, Typography, useTheme } from '@mui/material';
import { useDeviceInfo } from '@terraware/web-components/utils';

import strings from 'src/strings';

type TimelineStep = {
  id: string;
  name: string;
  description: string;
};

type CurrentTimelineProps = {
  steps: TimelineStep[];
  currentIndex: number;
};

const CurrentTimeline = ({ steps, currentIndex }: CurrentTimelineProps): JSX.Element => {
  const theme = useTheme();

  const { isDesktop } = useDeviceInfo();

  const sliceTimeline = (timelineSteps: TimelineStep[], index: number): TimelineStep[] => {
    const numSteps = timelineSteps.length;
    if (numSteps === 0) {
      return [];
    }
    // If index is at the start
    if (index === 0) {
      return timelineSteps.slice(0, Math.min(3, numSteps));
    }
    // If index is at the end
    if (index === numSteps - 1) {
      return timelineSteps.slice(Math.max(0, numSteps - 3), numSteps);
    }
    // If index is in the middle
    return timelineSteps.slice(Math.max(0, index - 1), Math.min(index + 2, numSteps));
  };

  const displayPhases = sliceTimeline(steps, currentIndex);

  return (
    <Box
      sx={{
        borderRadius: theme.spacing(1),
        padding: theme.spacing(3),
        bgcolor: theme.palette.TwClrBgSecondary,
      }}
    >
      <Grid
        sx={{
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <Grid
          sx={{
            marginBottom: theme.spacing(2),
          }}
        >
          <Typography
            sx={{
              fontWeight: 600,
            }}
          >
            {strings.CURRENT_TIMELINE}
          </Typography>
        </Grid>
        <Grid>
          <Grid
            container
            wrap='nowrap'
            sx={{
              display: 'flex',
              flexDirection: isDesktop ? 'row' : 'column',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            {displayPhases.map((step, index) => {
              const isActivePhase = index === currentIndex;

              return (
                <Fragment key={step.id}>
                  {index > 0 ? (
                    <Grid key={index + 0.5} size='auto'>
                      <Box
                        sx={{
                          borderBottom: `1px solid ${theme.palette.TwClrBgTertiary}`,
                          borderLeft: `1px solid ${theme.palette.TwClrBgTertiary}`,
                          height: isDesktop ? undefined : '40px',
                          width: isDesktop ? '40px' : undefined,
                          marginX: theme.spacing(2),
                          marginY: isDesktop ? undefined : theme.spacing(3),
                        }}
                      />
                    </Grid>
                  ) : null}
                  <Grid
                    key={index}
                    size={isDesktop ? undefined : 12}
                    sx={{
                      color: theme.palette.TwClrBaseBlack,
                      alignSelf: 'start',
                    }}
                  >
                    {(isDesktop || isActivePhase) && (
                      <Box
                        sx={{
                          bgcolor: isActivePhase ? theme.palette.TwClrBgBrand : '',
                          width: '100%',
                          marginBottom: theme.spacing(1),
                          borderRadius: theme.spacing(0.5),
                          padding: theme.spacing(0.5),
                          minHeight: theme.spacing(3),
                        }}
                      >
                        {isActivePhase && (
                          <Typography
                            color={theme.palette.TwClrBaseWhite}
                            sx={{
                              fontWeight: 600,
                              fontSize: '12px',
                              lineHeight: '16px',
                              textAlign: 'center',
                            }}
                          >
                            {strings.YOU_ARE_HERE}
                          </Typography>
                        )}
                      </Box>
                    )}

                    <Typography
                      sx={{
                        fontWeight: 600,
                        marginBottom: theme.spacing(1),
                      }}
                    >
                      {step.name}
                    </Typography>
                    <Typography>{step.description}</Typography>
                  </Grid>
                </Fragment>
              );
            })}
          </Grid>
        </Grid>
      </Grid>
    </Box>
  );
};

export default CurrentTimeline;
