import { useMemo } from 'react';

import { Box, Divider, Typography, useTheme } from '@mui/material';
import { IconTooltip } from '@terraware/web-components';
import { useDeviceInfo } from '@terraware/web-components/utils';

import Link from 'src/components/common/Link';
import { APP_PATHS } from 'src/constants';
import { useOrganizationSpecies } from 'src/hooks/useOrganizationSpecies';
import { useLocalization } from 'src/providers';
import { PlotsWithObservationsSearchResult } from 'src/scenes/SurvivalRateSettings/types';
import strings from 'src/strings';
import { PlotT0Data, SpeciesPlot } from 'src/types/Tracking';
import { getShortDate } from 'src/utils/dateFormatter';
import { roundToDecimal } from 'src/utils/numbers';

type PlotT0BoxProps = {
  plot: PlotsWithObservationsSearchResult;
  plantingSiteId: number;
  t0Plot?: PlotT0Data;
  withdrawnSpeciesPlot?: SpeciesPlot;
};

const PlotT0Box = ({ plot, t0Plot, withdrawnSpeciesPlot }: PlotT0BoxProps) => {
  const theme = useTheme();
  const { speciesById } = useOrganizationSpecies();
  const { activeLocale } = useLocalization();
  const { isMobile } = useDeviceInfo();

  const getPlotTotalDensity = useMemo(() => {
    const total = t0Plot?.densityData.reduce((sum, density) => sum + density.plotDensity, 0);
    return total ? roundToDecimal(total, 1) : undefined;
  }, [t0Plot]);

  const someWithdrawnSpeciesMissing = useMemo(() => {
    return withdrawnSpeciesPlot?.species.some((withdrawnSp) => {
      if (!t0Plot?.densityData.find((dd) => dd.speciesId.toString() === withdrawnSp.speciesId.toString())) {
        return true;
      }
    });
  }, [t0Plot, withdrawnSpeciesPlot]);

  const observationPlot = useMemo(() => {
    return plot.observationPlots.find((op) => op.observation_id === t0Plot?.observationId?.toString());
  }, [plot.observationPlots, t0Plot?.observationId]);

  const sortedDensityData = [...(t0Plot?.densityData ?? [])].sort((a, b) => {
    const nameA = speciesById[a.speciesId]?.scientificName ?? '';
    const nameB = speciesById[b.speciesId]?.scientificName ?? '';
    return nameA.localeCompare(nameB, activeLocale ?? undefined);
  });

  return (
    <>
      <Box
        sx={{
          display: 'flex',
          flexDirection: isMobile ? 'column' : 'row',
          paddingY: theme.spacing(2),
          gap: theme.spacing(2),
        }}
      >
        {isMobile && (
          <Box>
            <Box
              sx={{
                display: 'flex',
                flexDirection: 'column',
                padding: 1,
                background: theme.palette.TwClrBgSecondary,
              }}
            >
              <Box
                sx={{
                  display: 'flex',
                  paddingRight: 3,
                }}
              >
                <Typography
                  sx={{
                    fontWeight: 600,
                    paddingRight: 0.5,
                  }}
                >
                  {strings.STRATUM}
                </Typography>
                <Typography>{plot.substratum_stratum_name}</Typography>
              </Box>
              <Box
                sx={{
                  display: 'flex',
                }}
              >
                <Typography
                  sx={{
                    fontWeight: 600,
                    paddingRight: 0.5,
                  }}
                >
                  {strings.SUBSTRATUM}
                </Typography>
                <Typography>{plot.substratum_name}</Typography>
              </Box>
            </Box>
          </Box>
        )}
        <Box
          sx={{
            minHeight: '100px',
            minWidth: '80px',
            display: 'flex',
            alignItems: 'center',
            background: theme.palette.TwClrBaseGray050,
            justifyContent: 'center',
          }}
        >
          <Box
            sx={{
              textAlign: 'center',
            }}
          >
            <Typography
              sx={{
                fontWeight: 600,
              }}
            >
              {strings.PLOT}
            </Typography>
            <Typography>{plot.name}</Typography>
          </Box>
        </Box>
        <Box
          sx={{
            flexGrow: 1,
            display: 'flex',
            alignItems: 'center',
          }}
        >
          {t0Plot && (t0Plot.observationId || (!t0Plot.observationId && !someWithdrawnSpeciesMissing)) ? (
            <Box>
              <Box
                sx={{
                  display: 'flex',
                  paddingBottom: 3,
                }}
              >
                <Typography
                  color={theme.palette.TwClrTxtSuccess}
                  sx={{
                    fontWeight: 500,
                    paddingRight: 2,
                  }}
                >
                  {strings.T0_DATA_IS_SET}
                </Typography>
                {t0Plot.observationId ? (
                  <Typography
                    sx={{
                      fontWeight: 500,
                    }}
                  >
                    {strings.formatString(
                      strings.USING_OBSERVATION_DATA_FROM,
                      <Link
                        fontSize={'16px'}
                        to={APP_PATHS.OBSERVATION_DETAILS_V2.replace(':observationId', t0Plot.observationId.toString())}
                      >
                        {observationPlot ? getShortDate(observationPlot.observation_completedTime, activeLocale) : ''}
                      </Link>
                    )}
                  </Typography>
                ) : (
                  <Typography>{strings.USING_ENTERED_PLANT_DENSITY}</Typography>
                )}
              </Box>
              {t0Plot.densityData && (
                <Box>
                  <table>
                    <thead style={{ textAlign: 'left' }}>
                      <tr>
                        <th style={{ paddingRight: '64px' }}>
                          <Box
                            sx={{
                              display: 'flex',
                            }}
                          >
                            {strings.SPECIES} <IconTooltip title={strings.SPECIES_TOOLTIP} />
                          </Box>
                        </th>
                        <th>
                          <Box
                            sx={{
                              display: 'flex',
                            }}
                          >
                            {strings.PLANT_DENSITY}
                            <IconTooltip title={strings.PLANT_DENSITY_TOOLTIP} />
                          </Box>
                          <Typography
                            sx={{
                              fontSize: '14px',
                              fontWeight: 600,
                            }}
                          >
                            ({strings.PLANTS_PER_HA_LC})
                          </Typography>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {sortedDensityData.map((densityData, index) => (
                        <tr key={index}>
                          <td style={{ paddingRight: '64px' }}>{speciesById[densityData.speciesId]?.scientificName}</td>
                          <td>{roundToDecimal(densityData.plotDensity, 1)}</td>
                        </tr>
                      ))}
                      <tr>
                        <td style={{ paddingRight: '64px' }}>
                          <Box
                            sx={{
                              display: 'flex',
                            }}
                          >
                            <Typography
                              sx={{
                                fontWeight: 600,
                              }}
                            >
                              {strings.ALL_SPECIES}
                            </Typography>
                            <IconTooltip title={strings.TOTAL_DENSITY_VIEW_TOOLTIP} />
                          </Box>
                        </td>
                        <td>
                          <Typography
                            sx={{
                              fontWeight: 600,
                            }}
                          >
                            {getPlotTotalDensity}
                          </Typography>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </Box>
              )}
            </Box>
          ) : (
            <Typography
              color={theme.palette.TwClrTxtWarning}
              sx={{
                padding: 1,
                fontWeight: 500,
              }}
            >
              {strings.NOT_SET}
            </Typography>
          )}
        </Box>
        {!isMobile && (
          <Box>
            <Box
              sx={{
                display: 'flex',
                padding: 1,
                background: theme.palette.TwClrBgSecondary,
              }}
            >
              <Box
                sx={{
                  display: 'flex',
                  paddingRight: 3,
                }}
              >
                <Typography
                  sx={{
                    fontWeight: 600,
                    paddingRight: 0.5,
                  }}
                >
                  {strings.STRATUM}
                </Typography>
                <Typography>{plot.substratum_stratum_name}</Typography>
              </Box>
              <Box
                sx={{
                  display: 'flex',
                }}
              >
                <Typography
                  sx={{
                    fontWeight: 600,
                    paddingRight: 0.5,
                  }}
                >
                  {strings.SUBSTRATUM}
                </Typography>
                <Typography>{plot.substratum_name}</Typography>
              </Box>
            </Box>
          </Box>
        )}
      </Box>
      <Divider />
    </>
  );
};

export default PlotT0Box;
