import { useState } from 'react';

import { Alert, Box, CircularProgress, Divider, Skeleton, Stack, Typography } from '@mui/material';
import { Button } from '@terraware/web-components';

import Card from 'src/components/common/Card';
import DialogBox from 'src/components/common/DialogBox/DialogBox';
import EmptyMessage from 'src/components/common/EmptyMessage';
import { downloadCsvTemplateHandler } from 'src/components/common/ImportModal';
import ImportAccessionsModal from 'src/components/seeds/database/ImportAccessionsModal';
import { APP_PATHS } from 'src/constants';
import useNavigateTo from 'src/hooks/useNavigateTo';
import { useSyncNavigate } from 'src/hooks/useSyncNavigate';
import { useTrackEvent } from 'src/hooks/useTrackEvent';
import { MIXPANEL_EVENTS } from 'src/mixpanelEvents';
import { useLocalization } from 'src/providers';
import { useLazyGetAccessionsListUploadTemplateQuery } from 'src/queries/generated/accessionsV2';
import { useListSpeciesQuery } from 'src/queries/generated/species';
import MobileAppCard from 'src/scenes/Home/MobileAppCard';
import SelectSeedBankModal from 'src/scenes/SeedBanksRouter/SelectSeedBankModal';
import { type Facility } from 'src/types/Facility';

type Props = {
  canAddSeedBank: boolean;
  canAddAccessions: boolean;
  organizationId: number;
  seedBanks: Facility[];
  onImport: () => void;
};

const SeedBankOnboarding = ({ canAddSeedBank, canAddAccessions, organizationId, seedBanks, onImport }: Props) => {
  const { strings } = useLocalization();
  const navigate = useSyncNavigate();
  const { goToNewAccession } = useNavigateTo();
  const trackEvent = useTrackEvent();
  const [choosingSeedBank, setChoosingSeedBank] = useState(false);
  const [importFacility, setImportFacility] = useState<Facility>();
  const [showApp, setShowApp] = useState(false);
  const hasSeedBank = seedBanks.length > 0;
  const { currentData: species, isError: speciesFailed } = useListSpeciesQuery(
    { organizationId },
    { skip: !hasSeedBank || !canAddAccessions }
  );
  const [fetchAccessionsListUploadTemplate] = useLazyGetAccessionsListUploadTemplateQuery();
  const title = hasSeedBank
    ? canAddAccessions
      ? strings.ADD_YOUR_FIRST_ACCESSION
      : strings.NO_ACCESSIONS_YET
    : canAddSeedBank
      ? strings.SET_UP_YOUR_SEED_BANK
      : strings.NO_SEED_BANK_YET;
  const importAccessions = () => {
    if (seedBanks.length === 1) {
      setImportFacility(seedBanks[0]);
    } else {
      setChoosingSeedBank(true);
    }
  };
  const actions = [
    [
      strings.ADD_ACCESSIONS_ONE_AT_A_TIME,
      strings.ADD_ACCESSIONS_ONE_AT_A_TIME_DESCRIPTION,
      strings.NEW_ACCESSION,
      'add_accession',
      goToNewAccession,
    ],
    [
      strings.IMPORT_A_SPREADSHEET,
      strings.IMPORT_ACCESSIONS_WITH_TEMPLATE,
      strings.IMPORT_ACCESSIONS,
      'import_accessions',
      importAccessions,
    ],
    [
      strings.RECORD_IN_THE_FIELD,
      strings.RECORD_IN_THE_FIELD_DESCRIPTION,
      strings.GET_THE_APP,
      'mobile_app',
      () => setShowApp(true),
    ],
  ] as const;
  const renderAccessionActions = (disabled = false) => (
    <Stack
      direction={{ xs: 'column', md: 'row' }}
      spacing={2}
      divider={<Divider flexItem sx={{ borderBottomWidth: { md: 0 }, borderRightWidth: { md: 1 } }} />}
      sx={disabled ? { display: { xs: 'none', sm: 'flex' } } : undefined}
    >
      {actions.map(([label, description, buttonLabel, action, onClick], index) => (
        <Stack key={label} sx={{ flex: 1, alignItems: 'start' }} spacing={1}>
          <Typography component='h3' sx={{ fontWeight: 600 }}>
            {label}
          </Typography>
          <Typography variant='body2' sx={{ flex: 1 }}>
            {description}
          </Typography>
          <Button
            label={buttonLabel}
            priority={index === 0 ? 'primary' : 'secondary'}
            disabled={disabled}
            onClick={() => {
              if (!disabled) {
                trackEvent(MIXPANEL_EVENTS.SEEDS_DASHBOARD_EMPTY_STATE_ACTION, { state: 'no_accessions', action });
                onClick();
              }
            }}
          />
        </Stack>
      ))}
    </Stack>
  );

  return (
    <Stack spacing={3}>
      {!hasSeedBank && canAddSeedBank ? (
        <Card>
          <Stack spacing={2} divider={<Divider />}>
            <Box>
              <Typography component='h2' sx={{ fontSize: 24, fontWeight: 600 }}>
                {title}
              </Typography>
              <Typography sx={{ mt: 1 }}>{strings.SEED_BANK_SETUP_DESCRIPTION}</Typography>
            </Box>
            <Stack spacing={1} sx={{ alignItems: 'start' }}>
              <Typography component='h3' sx={{ fontWeight: 600 }}>
                1. {strings.ADD_SEED_BANK}
              </Typography>
              <Typography>{strings.ACCESSIONS_ONBOARDING_SEEDBANKS_MSG}</Typography>
              <Button
                label={strings.ADD_SEED_BANK}
                onClick={() => {
                  trackEvent(MIXPANEL_EVENTS.SEEDS_DASHBOARD_EMPTY_STATE_ACTION, {
                    state: 'no_seed_bank',
                    action: 'add_seed_bank',
                  });
                  navigate(APP_PATHS.SEED_BANKS_NEW);
                }}
              />
            </Stack>
            <Stack spacing={1}>
              <Typography component='h3' sx={{ fontWeight: 600 }}>
                2. {strings.ADD_YOUR_ACCESSIONS}
              </Typography>
              <Typography sx={{ color: 'text.secondary' }}>{strings.AVAILABLE_ONCE_YOU_HAVE_A_SEED_BANK}</Typography>
              {renderAccessionActions(true)}
            </Stack>
          </Stack>
        </Card>
      ) : !hasSeedBank || !canAddAccessions ? (
        <EmptyMessage
          title={title}
          text={
            hasSeedBank
              ? strings.ASK_ADMIN_OR_MANAGER_TO_ADD_ACCESSION
              : [strings.ASK_ADMIN_TO_SET_UP_SEED_BANK, canAddAccessions && strings.CAN_ADD_ACCESSIONS_AFTER_SETUP]
                  .filter(Boolean)
                  .join(' ')
          }
        />
      ) : !species ? (
        speciesFailed ? (
          <Alert severity='error'>{strings.GENERIC_ERROR}</Alert>
        ) : (
          <CircularProgress aria-label={strings.LOADING} />
        )
      ) : species.species.length === 0 ? (
        <EmptyMessage
          title={title}
          rowItems={[
            {
              title: strings.CREATE_SPECIES_LIST,
              text: strings.ACCESSIONS_ONBOARDING_SPECIES_MSG,
              buttonText: strings.GO_TO_SPECIES,
              onClick: () => navigate(APP_PATHS.SPECIES),
              altItem: {
                title: strings.IMPORT_ACCESSIONS_ALT_TITLE,
                text: strings.IMPORT_ACCESSIONS_WITH_TEMPLATE,
                linkText: strings.DOWNLOAD_THE_CSV_TEMPLATE,
                onLinkClick: () => {
                  void downloadCsvTemplateHandler(
                    () => fetchAccessionsListUploadTemplate().unwrap(),
                    strings.TEMPLATE_FILENAME_ACCESSIONS
                  );
                },
                buttonText: strings.IMPORT_ACCESSIONS,
                onClick: () => {
                  trackEvent(MIXPANEL_EVENTS.SEEDS_DASHBOARD_EMPTY_STATE_ACTION, {
                    state: 'no_accessions',
                    action: 'import_accessions',
                  });
                  importAccessions();
                },
              },
            },
          ]}
        />
      ) : (
        <Card>
          <Typography component='h2' sx={{ fontSize: 24, fontWeight: 600 }}>
            {title}
          </Typography>
          <Typography sx={{ mt: 1, mb: 3 }}>{strings.START_SEEDS_DASHBOARD}</Typography>
          {renderAccessionActions()}
        </Card>
      )}
      <Box inert aria-hidden sx={{ opacity: 0.65, maskImage: 'linear-gradient(black 30%, transparent)' }}>
        <Typography component='h2' sx={{ fontSize: 20, fontWeight: 600, mb: 2 }}>
          {strings.SEED_BANK_TOTALS}
        </Typography>
        <Card>
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
            {[strings.TOTAL_SEEDS_REMAINING, strings.SPECIES, strings.SEEDS_SENT_TO_NURSERY].map((label) => (
              <Box key={label} sx={{ flex: 1 }}>
                <Typography sx={{ fontWeight: 600 }}>{label}</Typography>
                <Skeleton animation={false} width={64} />
              </Box>
            ))}
          </Stack>
        </Card>
      </Box>
      {choosingSeedBank && (
        <SelectSeedBankModal
          open
          onClose={(facility) => {
            setChoosingSeedBank(false);
            setImportFacility(facility);
          }}
        />
      )}
      {importFacility && (
        <ImportAccessionsModal
          open
          facility={importFacility}
          onClose={() => setImportFacility(undefined)}
          reloadData={onImport}
        />
      )}
      {showApp && (
        <DialogBox
          open
          size='medium'
          title={strings.DOWNLOAD_THE_TERRAWARE_MOBILE_APP}
          onClose={() => setShowApp(false)}
        >
          <MobileAppCard description={strings.DOWNLOAD_THE_TERRAWARE_MOBILE_APP_DESCRIPTION} padding={0} />
        </DialogBox>
      )}
    </Stack>
  );
};

export default SeedBankOnboarding;
