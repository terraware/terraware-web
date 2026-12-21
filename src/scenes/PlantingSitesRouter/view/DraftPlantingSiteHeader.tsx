import { type JSX } from 'react';

import { Box, Typography, useTheme } from '@mui/material';
import { Button } from '@terraware/web-components';
import { useDeviceInfo } from '@terraware/web-components/utils';

import BackToLink from 'src/components/common/BackToLink';
import { APP_PATHS } from 'src/constants';
import { useOrganization } from 'src/providers';
import strings from 'src/strings';
import { DraftPlantingSite, SiteEditStep } from 'src/types/PlantingSite';
import { isAdmin } from 'src/utils/organization';

const continueSetupLabel = (step: SiteEditStep): string => {
  switch (step) {
    case 'exclusion_areas':
      return strings.CONTINUE_WITH_EXCLUSION_AREAS;
    case 'stratum_boundaries':
      return strings.CONTINUE_WITH_STRATUM_BOUNDARIES;
    case 'substratum_boundaries':
      return strings.CONTINUE_WITH_SUBSTRATUM_BOUNDARIES;
    default:
      return strings.CONTINUE_BOUNDARY_SETUP;
  }
};

export type DraftPlantingSiteHeaderProps = {
  onDelete: () => void;
  onEdit: () => void;
  plantingSite: DraftPlantingSite;
};

export default function DraftPlantingSiteHeader({
  onDelete,
  onEdit,
  plantingSite,
}: DraftPlantingSiteHeaderProps): JSX.Element {
  const { isMobile } = useDeviceInfo();
  const theme = useTheme();
  const { selectedOrganization } = useOrganization();

  return (
    <Box
      sx={{
        padding: theme.spacing(0, 3),
      }}
    >
      <Box
        sx={{
          marginBottom: theme.spacing(1.5),
        }}
      >
        <BackToLink id='back' to={APP_PATHS.PLANTING_SITES} name={strings.PLANTING_SITES} />
      </Box>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: theme.spacing(1.5),
          minHeight: '50px',
        }}
      >
        <Typography
          sx={{
            fontSize: '24px',
            fontWeight: 600,
            lineHeight: '32px',
          }}
        >
          {plantingSite.name}
        </Typography>
        {isAdmin(selectedOrganization) && (
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: theme.spacing(1.5),
              marginLeft: 'auto',
            }}
          >
            <Button
              icon='iconTrashCan'
              id='delete-draft-planting-site'
              label={isMobile ? undefined : strings.DELETE_DRAFT}
              onClick={onDelete}
              priority='secondary'
              size='medium'
              type='destructive'
            />
            <Button
              id='continue-draft-planting-site-setup'
              label={continueSetupLabel(plantingSite.siteEditStep)}
              onClick={onEdit}
              priority='primary'
              size='medium'
            />
          </Box>
        )}
      </Box>
    </Box>
  );
}
