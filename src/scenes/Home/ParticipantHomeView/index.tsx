import { Grid, useTheme } from '@mui/material';

import DismissibleWrapper from 'src/components/common/DismissibleWrapper';
import ParticipantPage from 'src/components/common/PageWithModuleTimeline/ParticipantPage';
import useOrganizationFeatures from 'src/hooks/useOrganizationFeatures';
import { useOrganization } from 'src/providers';
import VirtualWalkthroughMessages from 'src/scenes/VirtualWalkthrough/VirtualWalkthroughMessages';

import VirtualWalkthroughCard from '../TerrawareHomeView/VirtualWalkthroughCard';
import CurrentModule from './CurrentModule';
import Header from './Header';
import ToDo from './ToDo';
import WelcomeBanner from './WelcomeBanner';

const ParticipantHomeView = () => {
  const theme = useTheme();
  const { selectedOrganization } = useOrganization();
  const orgFeatures = useOrganizationFeatures();

  const virtualWalkthroughEnabled = !!orgFeatures?.virtualWalkthrough?.enabled;

  return (
    <ParticipantPage>
      <Grid
        sx={{
          display: 'flex',
          flexDirection: 'column',
          width: '100%',
        }}
      >
        <Grid>
          <Header />
        </Grid>

        {virtualWalkthroughEnabled && (
          <Grid
            sx={{
              marginTop: theme.spacing(2),
            }}
          >
            <VirtualWalkthroughMessages organizationId={selectedOrganization!.id} />
          </Grid>
        )}

        <DismissibleWrapper dontShowAgainPreferenceName={'dont-show-accelerator-welcome-banner'}>
          {(onClose) => (
            <Grid
              sx={{
                marginTop: theme.spacing(2),
              }}
            >
              <WelcomeBanner onClose={onClose} />
            </Grid>
          )}
        </DismissibleWrapper>

        <Grid
          sx={{
            marginTop: theme.spacing(2),
          }}
        >
          <ToDo />
        </Grid>

        {virtualWalkthroughEnabled && (
          <Grid
            sx={{
              marginTop: theme.spacing(2),
            }}
          >
            <VirtualWalkthroughCard />
          </Grid>
        )}

        <Grid
          sx={{
            marginTop: theme.spacing(2),
          }}
        >
          <CurrentModule />
        </Grid>
      </Grid>
    </ParticipantPage>
  );
};

export default ParticipantHomeView;
