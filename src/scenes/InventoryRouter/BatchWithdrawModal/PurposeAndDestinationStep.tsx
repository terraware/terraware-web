import { type JSX, useEffect, useMemo } from 'react';

import { Box, FormControlLabel, Radio, RadioGroup, Tooltip, Typography, useTheme } from '@mui/material';
import { Dropdown, DropdownItem, Icon, IconTooltip } from '@terraware/web-components';
import { DateTime } from 'luxon';

import ProjectsDropdown from 'src/components/ProjectsDropdown';
import WithdrawalCustomPurposeSelector from 'src/components/WithdrawalCustomPurposeSelector';
import DatePicker from 'src/components/common/DatePicker';
import TextField from 'src/components/common/Textfield/Textfield';
import { useProjects } from 'src/hooks/useProjects';
import { useLocalization, useOrganization } from 'src/providers';
import { useLazyListPlantingSeasonsQuery } from 'src/queries/generated/plantingSeasons';
import { useLazyListPlantingSitesQuery } from 'src/queries/generated/plantingSites';
import { SpeciesTargetForSubstratum } from 'src/queries/search/speciesTargetsForSubstratum';
import { NurseryWithdrawalPurpose, NurseryWithdrawalRequestPurposes } from 'src/types/Batch';
import { Project } from 'src/types/Project';
import { getMediumDate } from 'src/utils/dateFormatter';

import SpeciesTargetsTable from './SpeciesTargetsTable';
import { BatchInfo, BatchWithdrawDraft, PlantingDateForWithdrawal } from './types';

const NO_PLANTING_SEASON_VALUE = 'no-planting-season';

type PurposeAndDestinationStepProps = {
  batches: BatchInfo[];
  contributor: boolean;
  draft: BatchWithdrawDraft;
  plantingDates: PlantingDateForWithdrawal[];
  speciesTargets?: SpeciesTargetForSubstratum[];
  onChange: (next: Partial<BatchWithdrawDraft>) => void;
  onCustomPurposeBusyChange?: (busy: boolean) => void;
};

const PurposeAndDestinationStep = ({
  batches,
  contributor,
  draft,
  plantingDates,
  speciesTargets,
  onChange,
  onCustomPurposeBusyChange,
}: PurposeAndDestinationStepProps): JSX.Element => {
  const theme = useTheme();
  const { activeLocale, strings } = useLocalization();
  const { selectedOrganization } = useOrganization();
  const organizationId = selectedOrganization?.id;
  const { availableProjects: projects } = useProjects();

  const [
    listPlantingSites,
    { data: plantingSitesData, isFetching: isPlantingSitesLoading, isUninitialized: isPlantingSitesUninitialized },
  ] = useLazyListPlantingSitesQuery();
  const [listPlantingSeasons, { data: plantingSeasonsData }] = useLazyListPlantingSeasonsQuery();

  useEffect(() => {
    if (organizationId) {
      // `full: true` returns each site's strata/substrata, which we need to
      // populate the Stratum/Substratum dropdowns without a second request.
      void listPlantingSites({ organizationId, full: true }, true);
      void listPlantingSeasons({ organizationId }, true);
    }
  }, [organizationId, listPlantingSites, listPlantingSeasons]);

  const plantingSites = useMemo(() => plantingSitesData?.sites ?? [], [plantingSitesData]);

  const selectedPlantingSite = useMemo(
    () => plantingSites.find((s) => s.id === draft.plantingSiteId),
    [plantingSites, draft.plantingSiteId]
  );

  const purpose = draft.purpose;
  const isPlanting = purpose === NurseryWithdrawalRequestPurposes.OUTPLANT;
  const isNurseryTransfer = purpose === NurseryWithdrawalRequestPurposes.NURSERY_TRANSFER;
  const shouldShowSpeciesTargets =
    isPlanting &&
    draft.plantingSeasonId !== undefined &&
    draft.stratumId !== undefined &&
    draft.substratumId !== undefined;

  const eligibleBatchesForFromNursery = useMemo(
    () => (isPlanting ? batches.filter((batch) => batch.readyQuantity > 0) : batches),
    [batches, isPlanting]
  );

  // From: Nursery options are restricted to nurseries that hold at least one
  // of the selected batches — a withdrawal can only span a single facility.
  const fromNurseryOptions = useMemo<DropdownItem[]>(() => {
    const facilityIdsInSelection = new Set(eligibleBatchesForFromNursery.map((b) => b.facilityId));
    const nurseries = (selectedOrganization?.facilities ?? []).filter(
      (f) => f.type === 'Nursery' && facilityIdsInSelection.has(f.id)
    );
    return nurseries.map((f) => ({ label: f.name, value: f.id }));
  }, [eligibleBatchesForFromNursery, selectedOrganization]);

  // To: Nursery (for transfers) excludes the From: Nursery; uses every nursery
  // in the org since destinations aren't constrained by the selected batches.
  const toNurseryOptions = useMemo<DropdownItem[]>(() => {
    const nurseries = (selectedOrganization?.facilities ?? []).filter((f) => f.type === 'Nursery');
    return nurseries.filter((f) => f.id !== draft.fromFacilityId).map((f) => ({ label: f.name, value: f.id }));
  }, [selectedOrganization, draft.fromFacilityId]);

  const availableProjectsForBatches = useMemo<Project[] | undefined>(
    () =>
      projects?.filter((project: Project) =>
        batches.some(
          (batch) =>
            batch.projectId === project.id &&
            (draft.fromFacilityId === undefined || batch.facilityId === draft.fromFacilityId) &&
            (!isPlanting || batch.readyQuantity > 0)
        )
      ),
    [batches, draft.fromFacilityId, isPlanting, projects]
  );

  const nurseryTransferDisabled = toNurseryOptions.length === 0;

  const plantingSiteOptions = useMemo<DropdownItem[]>(
    () =>
      plantingSites
        .toSorted((a, b) => a.name.localeCompare(b.name, activeLocale || undefined))
        .map((s) => ({ label: s.name, value: s.id })),
    [activeLocale, plantingSites]
  );

  // Non-closed seasons with species targets for the selected planting site.
  const selectableSeasonsForSite = useMemo(() => {
    const seasons = plantingSeasonsData?.seasons ?? [];
    if (!draft.plantingSiteId) {
      return [];
    }
    return seasons.filter(
      (s) => s.plantingSiteId === draft.plantingSiteId && s.status !== 'Closed' && s.speciesTargets.length > 0
    );
  }, [plantingSeasonsData, draft.plantingSiteId]);

  // The "Planting Season (optional)" selector is shown only when the org has
  // any non-closed planting season with species targets.
  const showPlantingSeasonSelector = useMemo(
    () => (plantingSeasonsData?.seasons ?? []).some((s) => s.status !== 'Closed' && s.speciesTargets.length > 0),
    [plantingSeasonsData]
  );

  const plantingSeasonOptions = useMemo<DropdownItem[]>(
    () => [
      { label: strings.NO_SEASON, value: NO_PLANTING_SEASON_VALUE },
      ...selectableSeasonsForSite
        .toSorted((a, b) => a.name.localeCompare(b.name, activeLocale || undefined))
        .map((s) => ({ label: s.name, value: s.id })),
    ],
    [activeLocale, selectableSeasonsForSite, strings.NO_SEASON]
  );

  // Stratum/Substratum options come from either the selected season's targets
  // or the planting site itself.
  const selectedSeason = useMemo(
    () => selectableSeasonsForSite.find((s) => s.id === draft.plantingSeasonId),
    [selectableSeasonsForSite, draft.plantingSeasonId]
  );

  const selectedPlantingDate = useMemo(
    () =>
      plantingDates.find(
        (plantingDate) => plantingDate.scheduledPlantingDateId === draft.scheduledPlantingDateRequestId
      ),
    [draft.scheduledPlantingDateRequestId, plantingDates]
  );

  const plantingDateOptions = useMemo<DropdownItem[]>(
    () =>
      plantingDates
        .toSorted((a, b) => a.date.localeCompare(b.date))
        .map((plantingDate) => ({
          label: getMediumDate(plantingDate.date, activeLocale),
          value: plantingDate.scheduledPlantingDateId,
        })),
    [activeLocale, plantingDates]
  );
  const plantingDateOptionalLabel = `${strings.PLANTING_DATE} (${strings.OPTIONAL.toLocaleLowerCase(
    activeLocale || undefined
  )})`;

  const { stratumOptions, substratumOptions } = useMemo(() => {
    const allStrata = selectedPlantingSite?.strata ?? [];
    if (selectedPlantingDate || selectedSeason) {
      const allowedSubstratumIds = new Set(
        selectedPlantingDate
          ? selectedPlantingDate.substrata.map((substratum) => substratum.substratumId)
          : selectedSeason?.speciesTargets.map((target) => target.substratumId)
      );
      const filteredStrata = allStrata
        .map((str) => ({
          ...str,
          substrata: str.substrata.filter((sub) => allowedSubstratumIds.has(sub.id)),
        }))
        .filter((str) => str.substrata.length > 0);
      return {
        stratumOptions: filteredStrata.map((s) => ({ label: s.name, value: s.id })),
        substratumOptions:
          filteredStrata
            .find((s) => s.id === draft.stratumId)
            ?.substrata.map((sub) => ({ label: sub.name, value: sub.id })) ?? [],
      };
    }
    return {
      stratumOptions: allStrata.map((s) => ({ label: s.name, value: s.id })),
      substratumOptions:
        allStrata.find((s) => s.id === draft.stratumId)?.substrata.map((sub) => ({ label: sub.name, value: sub.id })) ??
        [],
    };
  }, [selectedPlantingDate, selectedPlantingSite, selectedSeason, draft.stratumId]);

  useEffect(() => {
    if (!isPlanting) {
      return;
    }
    if (draft.stratumId === undefined) {
      if (stratumOptions.length === 1) {
        onChange({ stratumId: Number(stratumOptions[0].value) });
      }
    } else if (draft.substratumId === undefined && substratumOptions.length === 1) {
      onChange({ substratumId: Number(substratumOptions[0].value) });
    }
  }, [draft.stratumId, draft.substratumId, isPlanting, onChange, stratumOptions, substratumOptions]);

  // Default From: Nursery to the batches' nursery if they all share one.
  useEffect(() => {
    if (draft.fromFacilityId === undefined && eligibleBatchesForFromNursery.length > 0) {
      const uniqueIds = Array.from(new Set(eligibleBatchesForFromNursery.map((b) => b.facilityId)));
      if (uniqueIds.length === 1) {
        onChange({ fromFacilityId: uniqueIds[0] });
      }
    }
  }, [draft.fromFacilityId, eligibleBatchesForFromNursery, onChange]);

  useEffect(() => {
    if (
      draft.fromFacilityId !== undefined &&
      !fromNurseryOptions.some((option) => Number(option.value) === draft.fromFacilityId)
    ) {
      onChange({ fromFacilityId: undefined });
    }
  }, [draft.fromFacilityId, fromNurseryOptions, onChange]);

  useEffect(() => {
    if (
      draft.projectId !== undefined &&
      availableProjectsForBatches &&
      !availableProjectsForBatches.some((project) => project.id === draft.projectId)
    ) {
      onChange({ projectId: undefined });
    }
  }, [availableProjectsForBatches, draft.projectId, onChange]);

  const hasReadyQuantities = useMemo(
    () =>
      batches.some(
        (batch) =>
          (draft.fromFacilityId === undefined || batch.facilityId === draft.fromFacilityId) && batch.readyQuantity > 0
      ),
    [batches, draft.fromFacilityId]
  );

  const noReadySeedlings = !hasReadyQuantities;
  const plantingSitesLoaded = !isPlantingSitesUninitialized && !isPlantingSitesLoading;
  const plantingSitesDisabled = plantingSitesLoaded && plantingSites.length === 0;
  const outplantDisabled = noReadySeedlings || plantingSitesDisabled;

  useEffect(() => {
    if (draft.purpose === NurseryWithdrawalRequestPurposes.OUTPLANT && outplantDisabled) {
      onChange({ purpose: NurseryWithdrawalRequestPurposes.NURSERY_TRANSFER });
    }
  }, [draft.purpose, onChange, outplantDisabled]);

  useEffect(() => {
    if (draft.purpose === NurseryWithdrawalRequestPurposes.NURSERY_TRANSFER && nurseryTransferDisabled) {
      onChange({ destinationFacilityId: undefined, purpose: NurseryWithdrawalRequestPurposes.DEAD });
    }
  }, [draft.purpose, nurseryTransferDisabled, onChange]);

  const outplantLabel = (
    <>
      {strings.PLANTING}
      {plantingSitesDisabled ? (
        <IconTooltip placement='top' title={strings.PLANTINGS_REQUIRE_PLANTING_SITES} />
      ) : (
        <IconTooltip placement='top' title={strings.PLANTINGS_REQUIRE_READY_TO_PLANT_SEEDLINGS} />
      )}
    </>
  );

  const nurseryTransferLabel = (
    <>
      {strings.NURSERY_TRANSFER}
      {nurseryTransferDisabled && (
        <IconTooltip placement='top' title={strings.NURSERY_TRANSFERS_REQUIRE_DESTINATIONS} />
      )}
    </>
  );

  const fieldRowSx = {
    display: 'flex',
    gap: theme.spacing(2),
    flexWrap: 'wrap',
  } as const;

  const fieldCellSx = {
    flex: `0 1 calc((100% - ${theme.spacing(2)}) / 2)`,
    minWidth: '240px',
    maxWidth: '320px',
  } as const;

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        gap: theme.spacing(2),
      }}
    >
      <Box
        sx={{
          display: 'flex',
          alignItems: 'flex-start',
          gap: theme.spacing(2),
          flexWrap: 'wrap',
        }}
      >
        <Typography
          color={theme.palette.TwClrTxtSecondary}
          sx={{
            fontSize: '14px',
            fontWeight: 500,
            paddingTop: theme.spacing(1.25),
          }}
        >
          {strings.PURPOSE_REQUIRED}
        </Typography>
        <RadioGroup
          value={purpose}
          onChange={(_event, value) => onChange({ purpose: value as NurseryWithdrawalPurpose })}
        >
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              flexWrap: 'wrap',
            }}
          >
            <FormControlLabel value={NurseryWithdrawalRequestPurposes.DEAD} control={<Radio />} label={strings.DEAD} />
            {!contributor && (
              <FormControlLabel
                value={NurseryWithdrawalRequestPurposes.OUTPLANT}
                control={<Radio />}
                label={outplantLabel}
                disabled={outplantDisabled}
              />
            )}
            <FormControlLabel
              value={NurseryWithdrawalRequestPurposes.NURSERY_TRANSFER}
              control={<Radio />}
              label={nurseryTransferLabel}
              disabled={nurseryTransferDisabled}
            />
          </Box>
          {/* Other carries a name, so it gets a line of its own rather than squeezing the field. */}
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: theme.spacing(1),
              flexWrap: 'wrap',
            }}
          >
            <FormControlLabel
              value={NurseryWithdrawalRequestPurposes.OTHER}
              control={<Radio />}
              label={strings.OTHER_COLON}
              sx={{ marginRight: 0 }}
            />
            <WithdrawalCustomPurposeSelector
              type='Nursery'
              value={draft.customPurpose}
              disabled={purpose !== NurseryWithdrawalRequestPurposes.OTHER}
              onChange={(customPurpose) => onChange({ purpose: NurseryWithdrawalRequestPurposes.OTHER, customPurpose })}
              onBusyChange={onCustomPurposeBusyChange}
              sx={{ width: '280px', textAlign: 'left' }}
            />
          </Box>
        </RadioGroup>
      </Box>

      <Box sx={fieldRowSx}>
        {/* With one nursery to withdraw from there is nothing to choose: the summary card names it. */}
        {fromNurseryOptions.length > 1 && (
          <Box sx={fieldCellSx}>
            <Dropdown
              id='from-nursery'
              label={strings.FROM_NURSERY_REQUIRED}
              options={fromNurseryOptions}
              selectedValue={draft.fromFacilityId}
              onChange={(value) => onChange({ fromFacilityId: value !== undefined ? Number(value) : undefined })}
              fullWidth
              sx={{ textAlign: 'left' }}
            />
          </Box>
        )}

        {batches.length > 1 && (availableProjectsForBatches?.length ?? 0) > 0 && (
          <Box
            sx={[
              {
                textAlign: 'left',
              },
              ...(Array.isArray(fieldCellSx) ? fieldCellSx : [fieldCellSx]),
            ]}
          >
            <ProjectsDropdown<{ projectId?: number }>
              availableProjects={availableProjectsForBatches}
              label={strings.PROJECT}
              record={{ projectId: draft.projectId }}
              setRecord={(setFn) => {
                const nextRecord = setFn({ projectId: draft.projectId });
                onChange({ projectId: nextRecord.projectId });
              }}
            />
          </Box>
        )}
      </Box>

      {isPlanting && (
        <Box sx={fieldRowSx}>
          <Box sx={fieldCellSx}>
            <Dropdown
              id='to-planting-site'
              label={strings.TO_PLANTING_SITE_REQUIRED}
              options={plantingSiteOptions}
              selectedValue={draft.plantingSiteId}
              onChange={(value) =>
                onChange({
                  plantingSiteId: value !== undefined ? Number(value) : undefined,
                  plantingSeasonId: undefined,
                  scheduledPlantingDateRequestId: undefined,
                  stratumId: undefined,
                  substratumId: undefined,
                })
              }
              fullWidth
              sx={{ textAlign: 'left' }}
            />
          </Box>
        </Box>
      )}

      {isPlanting && showPlantingSeasonSelector && (
        <Box sx={fieldRowSx}>
          <Box sx={fieldCellSx}>
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: theme.spacing(0.5),
                marginBottom: theme.spacing(0.5),
              }}
            >
              <Typography
                color={theme.palette.TwClrTxtSecondary}
                sx={{
                  fontSize: '14px',
                }}
              >
                {strings.PLANTING_SEASON_OPTIONAL}
              </Typography>
              <Tooltip title={strings.PLANTING_SEASON_OPTIONAL_TOOLTIP}>
                <Box
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                  }}
                >
                  <Icon name='info' size='small' fillColor={theme.palette.TwClrIcnSecondary} />
                </Box>
              </Tooltip>
            </Box>
            {draft.plantingSiteId !== undefined && selectableSeasonsForSite.length === 0 ? (
              <Typography
                sx={{
                  fontSize: '16px',
                  fontWeight: 500,
                  textAlign: 'left',
                }}
              >
                {strings.NO_ACTIVE_SEASONS_FOR_SITE}
              </Typography>
            ) : (
              <Dropdown
                id='planting-season'
                label=''
                options={plantingSeasonOptions}
                selectedValue={draft.plantingSeasonId ?? NO_PLANTING_SEASON_VALUE}
                onChange={(value) =>
                  onChange({
                    plantingSeasonId:
                      value !== undefined && value !== '' && value !== NO_PLANTING_SEASON_VALUE
                        ? Number(value)
                        : undefined,
                    scheduledPlantingDateRequestId: undefined,
                    stratumId: undefined,
                    substratumId: undefined,
                  })
                }
                fullWidth
                sx={{ textAlign: 'left' }}
              />
            )}
          </Box>
          {draft.plantingSeasonId !== undefined && plantingDates.length > 0 && (
            <Box sx={fieldCellSx}>
              <Dropdown
                id='planting-date'
                label={plantingDateOptionalLabel}
                options={plantingDateOptions}
                selectedValue={draft.scheduledPlantingDateRequestId}
                onChange={(value) =>
                  onChange({
                    scheduledPlantingDateRequestId: value !== undefined && value !== '' ? Number(value) : undefined,
                  })
                }
                fullWidth
                sx={{ textAlign: 'left' }}
              />
            </Box>
          )}
        </Box>
      )}

      {isPlanting && !!selectedPlantingSite?.strata?.length && (
        <Box sx={fieldRowSx}>
          <Box sx={fieldCellSx}>
            <Dropdown
              id='stratum'
              label={strings.STRATUM_REQUIRED}
              options={stratumOptions}
              selectedValue={draft.stratumId}
              onChange={(value) =>
                onChange({
                  stratumId: value !== undefined ? Number(value) : undefined,
                  substratumId: undefined,
                })
              }
              fullWidth
              sx={{ textAlign: 'left' }}
            />
          </Box>
          <Box sx={fieldCellSx}>
            <Dropdown
              id='substratum'
              label={strings.SUBSTRATUM_REQUIRED}
              options={substratumOptions}
              selectedValue={draft.substratumId}
              onChange={(value) => onChange({ substratumId: value !== undefined ? Number(value) : undefined })}
              fullWidth
              disabled={draft.stratumId === undefined}
              sx={{ textAlign: 'left' }}
            />
          </Box>
        </Box>
      )}

      {shouldShowSpeciesTargets && speciesTargets && speciesTargets.length > 0 && (
        <SpeciesTargetsTable rows={speciesTargets} />
      )}

      {isNurseryTransfer && (
        <Box sx={fieldRowSx}>
          <Box sx={fieldCellSx}>
            <Dropdown
              id='to-nursery'
              label={strings.TO_NURSERY_REQUIRED}
              options={toNurseryOptions}
              selectedValue={draft.destinationFacilityId}
              onChange={(value) => onChange({ destinationFacilityId: value !== undefined ? Number(value) : undefined })}
              fullWidth
              sx={{ textAlign: 'left' }}
            />
          </Box>
        </Box>
      )}

      <Box sx={fieldRowSx}>
        <Box sx={fieldCellSx}>
          <DatePicker
            id='withdraw-date'
            label={strings.WITHDRAW_DATE_REQUIRED}
            value={draft.withdrawnDate}
            onDateChange={(value?: DateTime) => onChange({ withdrawnDate: value?.toISODate() ?? '' })}
            aria-label='withdraw-date'
            sx={{ textAlign: 'left', width: '100%' }}
          />
        </Box>
      </Box>

      <Box>
        <TextField
          id='notes'
          type='textarea'
          label={strings.NOTES_OPTIONAL}
          value={draft.notes}
          onChange={(value) => onChange({ notes: String(value ?? '') })}
          sx={{ textAlign: 'left' }}
        />
      </Box>
    </Box>
  );
};

export default PurposeAndDestinationStep;
