import { Grid, useTheme } from '@mui/material';

import Page, { PageProps } from 'src/components/Page';
import useDeviceInfo from 'src/utils/useDeviceInfo';

import ModuleTimeline, { ModuleTimelineProps } from './ModuleTimeline';

const PageWithModuleTimeline = (props: PageProps & ModuleTimelineProps) => {
  const theme = useTheme();
  const { isDesktop } = useDeviceInfo();
  const { contentStyle, titleStyle, titleContainerStyle } = props;

  const desktopContainerStyles = {
    paddingTop: 0,
    paddingLeft: 0,
    paddingRight: theme.spacing(2),
  };

  return (
    <Grid
      container
      spacing={theme.spacing(0)}
      sx={{
        paddingRight: '24px',
      }}
    >
      <Grid
        sx={{
          maxWidth: { xs: '100%', sm: '100%', md: '100%', lg: 'calc(100% - 206px)', xl: 'calc(100% - 206px)' },
          width: '100%',
        }}
      >
        <Page
          {...props}
          containerStyles={isDesktop ? desktopContainerStyles : {}}
          contentStyle={contentStyle}
          titleStyle={titleStyle}
          titleContainerStyle={titleContainerStyle}
        />
      </Grid>
      <Grid
        sx={{
          minWidth: '206px',
          display: { xs: 'none', sm: 'none', md: 'none', lg: 'block', xl: 'block' },
        }}
      >
        <ModuleTimeline {...props} />
      </Grid>
    </Grid>
  );
};

export default PageWithModuleTimeline;
