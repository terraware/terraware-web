import { type JSX } from 'react';
import { useParams } from 'react-router';

import { Box } from '@mui/material';
import { Tabs } from '@terraware/web-components';

import Page from 'src/components/Page';
import { APP_PATHS } from 'src/constants';
import useGetModule from 'src/hooks/useGetModule';
import strings from 'src/strings';
import useStickyTabs from 'src/utils/useStickyTabs';

import ContentAndMaterials from './ContentAndMaterials';
import Events from './Events';
import ModuleDetails from './ModuleDetails';

export default function ModuleView(): JSX.Element {
  const { moduleId } = useParams<{ moduleId: string }>();
  const { module, events } = useGetModule(Number(moduleId));

  const tabs = moduleId
    ? [
        {
          id: 'details',
          label: strings.DETAILS,
          children: <ModuleDetails module={module} moduleId={moduleId} />,
        },
        {
          id: 'contentAndMaterials',
          label: strings.CONTENT_AND_MATERIALS,
          children: <ContentAndMaterials module={module} deliverables={module?.deliverables ?? []} />,
        },
        {
          id: 'events',
          label: strings.EVENTS,
          children: <Events module={module} events={events} />,
        },
      ]
    : [];

  const { activeTab, onChangeTab } = useStickyTabs({
    defaultTab: 'details',
    tabs,
    viewIdentifier: 'accelerator-module',
  });

  return (
    <Page
      crumbs={[{ name: strings.MODULES, to: APP_PATHS.ACCELERATOR_MODULES }]}
      title={module?.name}
      contentStyle={{ display: 'contents' }}
    >
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          flexGrow: 1,

          '& .MuiTabPanel-root[hidden]': {
            flexGrow: 0,
          },

          '& .MuiTabPanel-root': {
            display: 'flex',
            flexDirection: 'column',
            flexGrow: 1,
          },

          '& >.MuiBox-root': {
            display: 'flex',
            flexDirection: 'column',
            flexGrow: 1,
          },

          '& .MuiTab-root': {
            textTransform: 'none',
          },
        }}
      >
        {moduleId && <Tabs activeTab={activeTab} onChangeTab={onChangeTab} tabs={tabs} />}
      </Box>
    </Page>
  );
}
