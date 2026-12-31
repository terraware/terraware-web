import { type JSX } from 'react';

import { Box, CircularProgress, Container, Grid, SxProps, Typography, useTheme } from '@mui/material';
import Cookies from 'cookies-js';

import MainPaper from 'src/components/MainPaper';
import PageHeader from 'src/components/PageHeader';
import Link from 'src/components/common/Link';
import SummaryPaper from 'src/components/common/SummaryPaper';
import TfMain from 'src/components/common/TfMain';
import Button from 'src/components/common/button/Button';
import Icon from 'src/components/common/icon/Icon';
import { APP_PATHS } from 'src/constants';
import { useFeatureEnabled } from 'src/features';
import { useSeedBankSummary } from 'src/hooks/useSeedBankSummary';
import { useSyncNavigate } from 'src/hooks/useSyncNavigate';
import { useOrganization } from 'src/providers/hooks';
import AccessionByStatus from 'src/scenes/SeedsDashboard/AccessionByStatus';
import SeedsDashboardV2 from 'src/scenes/SeedsDashboard/SeedsDashboardV2';
import strings from 'src/strings';
import { AccessionState, stateName } from 'src/types/Accession';
import useDeviceInfo from 'src/utils/useDeviceInfo';
import { useNumberFormatter } from 'src/utils/useNumberFormatter';

Cookies.defaults = {
  path: '/',
  secure: true,
};

export default function SeedsDashboard(): JSX.Element {
  const v2Enabled = useFeatureEnabled('Seeds Dashboard v2');
  const { selectedOrganization } = useOrganization();

  return v2Enabled && selectedOrganization ? (
    <SeedsDashboardV2 key={selectedOrganization.id} organization={selectedOrganization} />
  ) : (
    <SeedSummary />
  );
}

function SeedSummary(): JSX.Element {
  const numberFormatter = useNumberFormatter();
  const { selectedOrganization } = useOrganization();
  const navigate = useSyncNavigate();
  const { isMobile } = useDeviceInfo();
  const theme = useTheme();

  const seedBankSummary = useSeedBankSummary();
  const isEmptyState = seedBankSummary ? !seedBankSummary.value?.activeAccessions : false;
  const errorOccurred = seedBankSummary ? !seedBankSummary.requestSucceeded : false;

  const paperStyles: SxProps = {
    display: 'flex',
    overflow: 'auto',
    flexDirection: 'column',
    alignItems: 'start',
    borderRadius: '24px',
    border: 'none',
    backgroundColor: theme.palette.TwClrBg,
    padding: theme.spacing(3),
  };

  const cardGridSize = () => {
    if (isMobile) {
      return 12;
    }
    return 4;
  };

  const cardStates: AccessionState[] = [
    'Awaiting Check-In',
    'Awaiting Processing',
    'Processing',
    'Drying',
    'In Storage',
    'Used Up',
  ];

  return (
    <TfMain>
      <PageHeader page={strings.SEEDS_DASHBOARD} parentPage={strings.SEEDS} snackbarPageKey={'seeds'} />
      <Container maxWidth={false} disableGutters>
        {selectedOrganization && seedBankSummary ? (
          <Grid container spacing={3}>
            {isEmptyState === true && (
              <Grid size={12} sx={{ paddingBottom: theme.spacing(1) }}>
                <Box
                  sx={{
                    background: theme.palette.TwClrBgInfoTertiary,
                    border: `1px solid ${theme.palette.TwClrBrdrInfo}`,
                    borderRadius: '16px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'start',
                    padding: theme.spacing(2.25, 6, 2.25, 2.25),
                  }}
                >
                  <Box sx={{ flexGrow: 0, marginRight: '18px' }}>
                    <Icon fillColor={theme.palette.TwClrIcnInfo} name='info' size='large' />
                  </Box>
                  <Box sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column', alignItems: 'start' }}>
                    <Typography
                      sx={{
                        color: theme.palette.TwClrTxt,
                        fontWeight: 600,
                        size: '16px',
                        marginBottom: theme.spacing(1),
                      }}
                    >
                      {strings.DASHBOARD_MESSAGE_TITLE}
                    </Typography>
                    <Typography
                      sx={{
                        color: theme.palette.TwClrTxt,
                        fontWeight: 400,
                        size: '16px',
                        marginBottom: theme.spacing(2),
                      }}
                    >
                      {strings.DASHBOARD_MESSAGE}
                    </Typography>
                    <Box sx={{ alignSelf: 'end' }}>
                      <Button label={strings.GET_STARTED} onClick={() => navigate(APP_PATHS.ACCESSIONS)} />
                    </Box>
                  </Box>
                </Box>
              </Grid>
            )}
            <Grid size={12}>
              <Grid container spacing={3}>
                <Grid size={cardGridSize()}>
                  <MainPaper sx={paperStyles}>
                    <SummaryPaper
                      id='seedCount'
                      title={strings.TOTAL_SEED_COUNT}
                      icon='seedbankNav'
                      statistic={`${numberFormatter.format(seedBankSummary?.value?.seedsRemaining.total ?? 0)}${
                        seedBankSummary?.value?.seedsRemaining &&
                        seedBankSummary?.value?.seedsRemaining.unknownQuantityAccessions > 0
                          ? '+'
                          : ''
                      }`}
                      loading={seedBankSummary === undefined}
                      error={errorOccurred}
                    />
                  </MainPaper>
                </Grid>
                <Grid size={cardGridSize()}>
                  <MainPaper sx={paperStyles}>
                    <SummaryPaper
                      id='sessions'
                      title={strings.TOTAL_ACTIVE_ACCESSIONS}
                      icon='seeds'
                      statistic={numberFormatter.format(seedBankSummary?.value?.activeAccessions ?? 0)}
                      loading={seedBankSummary === undefined}
                      error={errorOccurred}
                      tooltipTitle={strings.TOOLTIP_DASHBOARD_TOTAL_ACTIVE_ACCESSIONS}
                    />
                  </MainPaper>
                </Grid>
                <Grid size={cardGridSize()}>
                  <MainPaper sx={paperStyles}>
                    <SummaryPaper
                      id='species'
                      title={strings.NUMBER_OF_SPECIES}
                      icon='species'
                      statistic={numberFormatter.format(seedBankSummary?.value?.species ?? 0)}
                      statisticLink={`${APP_PATHS.ACCESSIONS}?tab=bySpecies`}
                      loading={seedBankSummary === undefined}
                      error={errorOccurred}
                    />
                  </MainPaper>
                </Grid>
                <Grid size={12}>
                  <Box
                    sx={{
                      backgroundColor: theme.palette.TwClrBg,
                      border: 'none',
                      borderRadius: '24px',
                      padding: theme.spacing(3),
                    }}
                  >
                    <Box sx={{ display: 'flex', alignContent: 'center', alignItems: 'center' }}>
                      <Icon fillColor={theme.palette.TwClrIcnSecondary} name='futures' size='medium' />
                      <Typography
                        sx={{
                          color: theme.palette.TwClrTxt,
                          fontSize: '20px',
                          fontWeight: 600,
                          paddingLeft: theme.spacing(1),
                        }}
                      >
                        {strings.ACCESSION_BY_STATUS}
                      </Typography>
                    </Box>
                    <Grid container spacing={3} sx={{ marginBottom: theme.spacing(3.5) }}>
                      {cardStates.map((state) => (
                        <Grid key={state} size={cardGridSize()}>
                          <AccessionByStatus
                            label={stateName(state)}
                            status={state}
                            quantity={seedBankSummary.value?.accessionsByState[state]}
                          />
                        </Grid>
                      ))}
                    </Grid>
                    <Link to={`${APP_PATHS.ACCESSIONS}?stage=}`} fontSize='16px' style={{ marginRight: '12px' }}>
                      {strings.SEE_ALL_ACCESSIONS}
                    </Link>
                  </Box>
                </Grid>
              </Grid>
            </Grid>
          </Grid>
        ) : (
          <Box
            sx={{
              position: 'fixed',
              top: '50%',
              left: 'calc(50% + 100px)',
            }}
          >
            <CircularProgress />
          </Box>
        )}
      </Container>
    </TfMain>
  );
}
