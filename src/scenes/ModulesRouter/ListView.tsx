import { type JSX, useMemo } from 'react';

import { Box, Typography, useTheme } from '@mui/material';

import Card from 'src/components/common/Card';
import ParticipantPage from 'src/components/common/PageWithModuleTimeline/ParticipantPage';
import { useParticipantData } from 'src/providers/Participant/ParticipantContext';
import strings from 'src/strings';

import CurrentTimeline from './CurrentTimeline';
import ListModulesContent from './ListModulesContent';
import ListViewHeader from './ListViewHeader';

const phases = [
  {
    id: 'due-diligence',
    name: 'Phase 0 - Due Diligence',
    description:
      'Submit project-relevant documentation that prove that the statements provided in the ' +
      'application are truthful and accurate.',
  },
  {
    id: 'feasibility-study',
    name: 'Phase 1 - Feasibility Study',
    description:
      'Attend 10 weeks of training, and evaluate the strengths and risks of your proposed carbon project ' +
      'by submitting key information that will also be used to create a Feasibility Study document.',
  },
  {
    id: 'pdd-writing-and-registration',
    name: 'Phase 2 - PDD Writing & Registration',
    description:
      'Work toward having a PDA signed, a PDD written, and the PDD registered on Verra (Under Development & Full).',
  },
  {
    id: 'implement-and-monitor',
    name: 'Phase 3 - Implement and Monitor',
    description: 'Mock description',
  },
  {
    id: 'hidden-phase',
    name: 'Phase 4 - Should not be visible',
    description: 'Mock description',
  },
];

export default function ListView(): JSX.Element {
  const theme = useTheme();

  const { currentAcceleratorProject } = useParticipantData();

  // TODO - where will this be stored? Is this stored in the back end within another enum table?
  // Should we store it and localize it in the front end? Will it be stored somewhere an admin can edit it?
  // For now, I am hard coding it to get the UI done while we figure out where it belongs.
  const phaseDescription =
    'Phase 1 is divided into a series of modules that provide resources, such as live sessions and workshops, ' +
    'that help you keep your project on track with the program. Each module has a timeframe. Over the course of ' +
    'Phase 1, you will need to review all Phase 1 deliverables. The deliverables that are due or need review are ' +
    'displayed in the To Do list on your Home screen. Please log in to Terraware regularly to check which ' +
    'deliverables are due.';

  const dueDiligencePhaseDescription =
    'Terraformation conducts due diligence to help the company identify and verify potential partners. Terraformation may be required by law to collect certain information to meet its international compliance obligations. In other instances, Terraformation may be required by investors to collect certain information before they will invest in the project. Finally, some information is required in order to register the project with Verra or another carbon registry.';

  const currentPhaseIndex = useMemo(
    () => phases.findIndex((phase) => phase.name === currentAcceleratorProject?.phase),
    [currentAcceleratorProject]
  );

  return (
    <ParticipantPage
      title={strings.ALL_MODULES}
      isLoading={!currentAcceleratorProject}
      contentStyle={{ paddingLeft: '24px' }}
    >
      <Box sx={{ paddingBottom: 2 }}>
        <ListViewHeader />
      </Box>

      <Card style={{ width: '100%' }}>
        <CurrentTimeline steps={phases} currentIndex={currentPhaseIndex} />

        <Box
          sx={{
            paddingY: theme.spacing(3),
            borderBottom: `1px solid ${theme.palette.TwClrBgTertiary}`,
          }}
        >
          <Typography>{currentPhaseIndex === 0 ? dueDiligencePhaseDescription : phaseDescription}</Typography>
        </Box>

        <ListModulesContent />
      </Card>
    </ParticipantPage>
  );
}
