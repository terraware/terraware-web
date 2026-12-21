import { type JSX, useMemo, useState } from 'react';

import { Box, Typography, useTheme } from '@mui/material';
import { BusySpinner, Dropdown, Icon } from '@terraware/web-components';

import DialogBox from 'src/components/common/DialogBox/DialogBox';
import Textfield from 'src/components/common/Textfield/Textfield';
import Button from 'src/components/common/button/Button';
import { useBotanicalCountries } from 'src/hooks/useBotanicalCountries';
import { useTrackEvent } from 'src/hooks/useTrackEvent';
import { MIXPANEL_EVENTS } from 'src/mixpanelEvents';
import { useLocalization } from 'src/providers';
import { useOverrideProjectSpeciesDataMutation } from 'src/queries/generated/species';
import strings from 'src/strings';
import { Project } from 'src/types/Project';
import useSnackbar from 'src/utils/useSnackbar';

import ProjectCheckSummary from './SpeciesCheck/ProjectCheckSummary';
import { NATIVITY_VALUES, Nativity, getNativityLabel } from './SpeciesCheck/types';

export type OverrideSpeciesModalProps = {
  onClose: () => void;
  speciesId: number;
  speciesName: string;
  project?: Project;
  targetName?: string;
  countryCode?: string;
  botanicalCountryCode?: string;
  currentNativity?: Nativity;
  currentJustification?: string;
};

export default function OverrideSpeciesModal({
  onClose,
  speciesId,
  speciesName,
  project,
  targetName,
  countryCode,
  botanicalCountryCode,
  currentNativity,
  currentJustification,
}: OverrideSpeciesModalProps): JSX.Element {
  const theme = useTheme();
  const snackbar = useSnackbar();
  const { countries } = useLocalization();
  const { botanicalCountries } = useBotanicalCountries();
  const [overrideSpecies, { isLoading: isBusy }] = useOverrideProjectSpeciesDataMutation();
  const trackEvent = useTrackEvent();

  const [nativity, setNativity] = useState<Nativity | undefined>(currentNativity);
  const [justification, setJustification] = useState<string>(currentJustification ?? '');

  const resolvedCountryCode = project?.countryCode ?? countryCode;
  const resolvedBotanicalCountryCode = project?.botanicalCountryCode ?? botanicalCountryCode;
  const resolvedTargetName = project?.name ?? targetName ?? '';

  const countryName = useMemo(
    () => countries?.find((country) => country.code === resolvedCountryCode)?.name,
    [countries, resolvedCountryCode]
  );
  const botanicalCountryName = useMemo(
    () => botanicalCountries.find((bc) => bc.code === resolvedBotanicalCountryCode)?.name,
    [botanicalCountries, resolvedBotanicalCountryCode]
  );

  const nativityOptions = NATIVITY_VALUES.map((value) => ({ label: getNativityLabel(value), value }));

  const onOverride = async () => {
    if (!nativity) {
      return;
    }
    try {
      await overrideSpecies({
        overrides: [
          {
            projectId: project?.id,
            speciesId,
            overriddenNativity: nativity,
            overriddenJustification: justification,
          },
        ],
      }).unwrap();
      trackEvent(MIXPANEL_EVENTS.SPECIES_INTELLIGENCE_OVERRIDE_CREATED, {
        project_scope: project?.id,
        species_id: speciesId,
        justification_length: justification.length,
      });
      onClose();
    } catch {
      trackEvent(MIXPANEL_EVENTS.SAVE_FAILED, { entity_type: 'species_intelligence_override' });
      snackbar.toastError();
    }
  };

  return (
    <>
      {isBusy && <BusySpinner withSkrim />}
      <DialogBox
        onClose={onClose}
        open={true}
        title={strings.EDIT_STATUS}
        size='large'
        scrolled
        middleButtons={[
          <Button
            id='cancel'
            key='cancel'
            label={strings.CANCEL}
            onClick={onClose}
            priority='secondary'
            type='passive'
            disabled={isBusy}
          />,
          <Button
            id='save'
            key='save'
            label={strings.SAVE}
            onClick={() => void onOverride()}
            disabled={isBusy || !nativity || justification.trim().length === 0}
          />,
        ]}
      >
        <Box
          sx={{
            display: 'flex',
            flexDirection: 'column',
            gap: theme.spacing(2),
            textAlign: 'left',
          }}
        >
          <Box
            sx={{
              backgroundColor: theme.palette.TwClrBgSecondary,
              padding: theme.spacing(2),
            }}
          >
            <ProjectCheckSummary
              projectName={resolvedTargetName}
              countryName={countryName}
              botanicalCountryName={botanicalCountryName}
            />
          </Box>
          <Box
            sx={{
              border: `1px solid ${theme.palette.TwClrBrdrTertiary}`,
              backgroundColor: theme.palette.TwClrBgWarningTertiary,
              padding: theme.spacing(2),
              display: 'flex',
              flexDirection: 'column',
              gap: theme.spacing(1.5),
            }}
          >
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: theme.spacing(1),
              }}
            >
              <Icon name='warning' size='medium' fillColor={theme.palette.TwClrIcnWarning} />
              <Typography
                color={theme.palette.TwClrTxt}
                sx={{
                  fontSize: '16px',
                  fontWeight: 500,
                }}
              >
                {speciesName}
              </Typography>
            </Box>
            <Dropdown
              id='override-status'
              label={strings.STATUS}
              options={nativityOptions}
              selectedValue={nativity}
              onChange={(value: string) => setNativity(value as Nativity)}
              fixedMenu
              required
            />
            <Textfield
              id='override-justification'
              label={strings.JUSTIFICATION}
              type='text'
              value={justification}
              onChange={(value) => setJustification(value as string)}
              required
            />
          </Box>
        </Box>
      </DialogBox>
    </>
  );
}
