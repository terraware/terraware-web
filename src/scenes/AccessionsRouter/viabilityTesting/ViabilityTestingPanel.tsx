import React, { type JSX } from 'react';
import { useParams } from 'react-router';

import { Box, Typography, useTheme } from '@mui/material';
import { Button, Icon } from '@terraware/web-components';
import { useDeviceInfo } from '@terraware/web-components/utils';

import useAccession from 'src/hooks/useAccession';
import strings from 'src/strings';
import { ViabilityTest } from 'src/types/Accession';

import ViabilityTestingDatabase from './ViabilityTestingDatabase';

type ViabilityTestingPanelProps = {
  canAddTest: boolean;
  setNewViabilityTestOpened: React.Dispatch<React.SetStateAction<boolean>>;
  setSelectedTest: React.Dispatch<React.SetStateAction<ViabilityTest | undefined>>;
  setViewViabilityTestModalOpened: React.Dispatch<React.SetStateAction<boolean>>;
};

export default function ViabilityTestingPanel(props: ViabilityTestingPanelProps): JSX.Element {
  const { canAddTest, setNewViabilityTestOpened, setSelectedTest, setViewViabilityTestModalOpened } = props;
  const { accessionId } = useParams<{ accessionId: string }>();
  const { accession } = useAccession(Number(accessionId));
  const { isMobile } = useDeviceInfo();
  const theme = useTheme();

  const onTestSelected = (test: ViabilityTest) => {
    setSelectedTest(test);
    setViewViabilityTestModalOpened(true);
  };

  return (
    <>
      {accession && accession.viabilityTests ? (
        <Box>
          <ViabilityTestingDatabase
            accession={accession}
            canAddTest={canAddTest}
            onNewViabilityTest={() => setNewViabilityTestOpened(true)}
            onSelectViabilityTest={onTestSelected}
          />
        </Box>
      ) : (
        <Box
          sx={{
            width: isMobile ? '100%' : '700px',
            textAlign: 'center',
            margin: '0 auto',
            padding: theme.spacing(9, 0),
          }}
        >
          <Typography>{strings.VIABILITY_TESTING_EMPTY_MESSAGE}</Typography>
          <Icon
            name='blobbyIconSeedBank'
            style={{
              width: '180px',
              height: '115px',
              margin: `${theme.spacing(2)} 0`,
            }}
          />
          {canAddTest ? (
            <Box>
              <Button priority='secondary' label={strings.ADD_TEST} onClick={() => setNewViabilityTestOpened(true)} />
            </Box>
          ) : null}
        </Box>
      )}
    </>
  );
}
