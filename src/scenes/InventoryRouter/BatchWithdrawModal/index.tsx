import { type JSX, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { Box, Step, StepLabel, Stepper, Typography, useTheme } from '@mui/material';
import { BusySpinner } from '@terraware/web-components';
import { getTodaysDateFormatted } from '@terraware/web-components/utils';
import { DateTime } from 'luxon';

import EmptyBatchesInfoModal from 'src/components/BatchWithdrawFlow/EmptyBatchesInfoModal';
import DialogBox from 'src/components/common/DialogBox/DialogBox';
import Button from 'src/components/common/button/Button';
import { useOrganizationSpecies } from 'src/hooks/useOrganizationSpecies';
import { useTrackEvent } from 'src/hooks/useTrackEvent';
import { useTrackModalAbandonment } from 'src/hooks/useTrackModalAbandonment';
import { MIXPANEL_EVENTS } from 'src/mixpanelEvents';
import { useLocalization, useOrganization } from 'src/providers';
import {
  useCreateBatchWithdrawalMutation,
  useUploadWithdrawalPhotoMutation,
} from 'src/queries/generated/nurseryWithdrawals';
import { useGetScheduledPlantingDatesQuery } from 'src/queries/generated/plantingSeasons';
import { useListPlantingSitesQuery } from 'src/queries/generated/plantingSites';
import { useLazyListBatchesByIdsQuery } from 'src/queries/search/batches';
import { useLazyListPlantingDateRequestsQuery } from 'src/queries/search/plantingDateRequests';
import { useLazyListSpeciesTargetsForSubstratumQuery } from 'src/queries/search/speciesTargetsForSubstratum';
import { NurseryWithdrawalRequestPurposes } from 'src/types/Batch';
import { isContributor } from 'src/utils/organization';
import { findScheduledDateForRequest } from 'src/utils/plantingDates';
import useSnackbar from 'src/utils/useSnackbar';
import { isCustomPurposeTooLong } from 'src/utils/withdrawalCustomPurposes';

import AddPhotosStep from './AddPhotosStep';
import PurposeAndDestinationStep from './PurposeAndDestinationStep';
import QuantitiesStep from './QuantitiesStep';
import { BatchInfo, BatchWithdrawDraft, BatchWithdrawQuantities, PlantingDateForWithdrawal } from './types';

type BatchWithdrawModalProps = {
  open: boolean;
  onClose: () => void;
  batchIds: number[];
};

type FlowStep = 0 | 1 | 2;

const todayIso = () => DateTime.local().toISODate() ?? '';

const withdrawalQuantityFields = (isPlanting: boolean): (keyof BatchWithdrawQuantities)[] =>
  isPlanting
    ? ['readyQuantityWithdrawn']
    : [
        'germinatingQuantityWithdrawn',
        'activeGrowthQuantityWithdrawn',
        'hardeningOffQuantityWithdrawn',
        'readyQuantityWithdrawn',
      ];

const batchQuantityForField = (batch: BatchInfo, field: keyof BatchWithdrawQuantities): number => {
  switch (field) {
    case 'germinatingQuantityWithdrawn':
      return batch.germinatingQuantity;
    case 'activeGrowthQuantityWithdrawn':
      return batch.activeGrowthQuantity;
    case 'hardeningOffQuantityWithdrawn':
      return batch.hardeningOffQuantity;
    case 'readyQuantityWithdrawn':
      return batch.readyQuantity;
  }
  return 0;
};

const BatchWithdrawModal = ({ open, onClose, batchIds }: BatchWithdrawModalProps): JSX.Element => {
  const theme = useTheme();
  const { strings } = useLocalization();
  const { selectedOrganization } = useOrganization();
  const { findSpeciesById } = useOrganizationSpecies();
  const snackbar = useSnackbar();
  const trackEvent = useTrackEvent();
  const markSubmitted = useTrackModalAbandonment('batch_withdraw', open);

  const [step, setStep] = useState<FlowStep>(0);
  const [showEmptyBatchesModal, setShowEmptyBatchesModal] = useState(false);

  const [
    listBatchesByIds,
    {
      currentData: batchesResult,
      originalArgs: batchesArgs,
      requestId: batchesRequestId,
      isFetching: isFetchingBatches,
      isSuccess: isBatchesSearchSuccess,
      isError: isBatchesSearchError,
    },
  ] = useLazyListBatchesByIdsQuery();
  // The search started when the modal opened. Only its result says whether there is anything to
  // withdraw; a cached result may be out of date, and the refetch after a withdrawal is expected to
  // find emptied batches.
  const openingRequestIdRef = useRef<string | undefined>(undefined);
  // The batch detail page keeps the modal mounted across batches, so the last result can be for a
  // different selection until the new search runs. Don't show or act on it.
  const searchedBatches =
    batchesArgs?.organizationId === selectedOrganization?.id && batchesArgs?.batchIds.join() === batchIds.join()
      ? batchesResult
      : undefined;
  const [listSpeciesTargets, speciesTargetsResult] = useLazyListSpeciesTargetsForSubstratumQuery();
  const [listPlantingDateRequests, plantingDateRequestsResult] = useLazyListPlantingDateRequestsQuery();
  const [createBatchWithdrawal, { isLoading: isCreating }] = useCreateBatchWithdrawalMutation();
  const [uploadWithdrawalPhoto] = useUploadWithdrawalPhotoMutation();

  const contributor = isContributor(selectedOrganization);

  const defaultDraft = useCallback(
    (): BatchWithdrawDraft => ({
      purpose: NurseryWithdrawalRequestPurposes.DEAD,
      customPurpose: '',
      withdrawnDate: todayIso(),
      notes: '',
      withdrawByBatch: {},
      photos: [],
    }),
    []
  );

  const [draft, setDraft] = useState<BatchWithdrawDraft>(defaultDraft);
  const [isCustomPurposeBusy, setIsCustomPurposeBusy] = useState(false);
  const [hasWithdrawn, setHasWithdrawn] = useState(false);
  const { currentData: scheduledDatesData } = useGetScheduledPlantingDatesQuery(draft.plantingSeasonId ?? 0, {
    skip: !open || draft.plantingSeasonId === undefined,
  });

  useEffect(() => {
    if (open && selectedOrganization && batchIds.length > 0) {
      openingRequestIdRef.current = listBatchesByIds({ organizationId: selectedOrganization.id, batchIds }).requestId;
    }
  }, [batchIds, listBatchesByIds, open, selectedOrganization]);

  const batches = useMemo(
    (): BatchInfo[] | undefined =>
      searchedBatches
        ?.map((b): BatchInfo => {
          const orgSpecies = findSpeciesById(Number(b.species_id));
          return {
            batchId: Number(b.id),
            batchNumber: String(b.batchNumber ?? ''),
            speciesId: Number(b.species_id),
            scientificName: orgSpecies?.scientificName ?? String(b.species_scientificName ?? ''),
            commonName: orgSpecies?.commonName ?? (b.species_commonName ? String(b.species_commonName) : undefined),
            facilityId: Number(b.facility_id),
            facilityName: String(b.facility_name ?? ''),
            germinatingQuantity: Number(b['germinatingQuantity(raw)'] ?? 0),
            activeGrowthQuantity: Number(b['activeGrowthQuantity(raw)'] ?? 0),
            hardeningOffQuantity: Number(b['hardeningOffQuantity(raw)'] ?? 0),
            readyQuantity: Number(b['readyQuantity(raw)'] ?? 0),
            totalQuantity: Number(b['totalQuantity(raw)'] ?? 0),
            projectId: b.project_id !== undefined && b.project_id !== null ? Number(b.project_id) : undefined,
            projectName: b.project_name ? String(b.project_name) : undefined,
          };
        })
        .filter((batch) => batch.totalQuantity + batch.germinatingQuantity > 0),
    [findSpeciesById, searchedBatches]
  );

  const updateDraft = useCallback((next: Partial<BatchWithdrawDraft>) => {
    setDraft((prev) => {
      // A withdrawal is bound to a single nursery; clear quantities when the
      // From: Nursery changes so the user re-enters them for the new batches.
      const nurseryChanged = 'fromFacilityId' in next && next.fromFacilityId !== prev.fromFacilityId;
      const projectChanged = 'projectId' in next && next.projectId !== prev.projectId;
      const nextPurpose = next.purpose ?? prev.purpose;
      const purposeChanged = 'purpose' in next && nextPurpose !== prev.purpose;
      const plantingModeChanged =
        purposeChanged &&
        (nextPurpose === NurseryWithdrawalRequestPurposes.OUTPLANT) !==
          (prev.purpose === NurseryWithdrawalRequestPurposes.OUTPLANT);
      const purposeChangedAwayFromPlanting =
        purposeChanged && nextPurpose !== NurseryWithdrawalRequestPurposes.OUTPLANT;
      const purposeChangedAwayFromOther = purposeChanged && nextPurpose !== NurseryWithdrawalRequestPurposes.OTHER;
      const resetPlantingTargets = nurseryChanged || purposeChangedAwayFromPlanting;
      const plantingSeasonChanged = 'plantingSeasonId' in next && next.plantingSeasonId !== prev.plantingSeasonId;
      const plantingDateChanged =
        'scheduledPlantingDateRequestId' in next &&
        next.scheduledPlantingDateRequestId !== prev.scheduledPlantingDateRequestId;
      return {
        ...prev,
        ...next,
        ...(nurseryChanged || projectChanged || plantingModeChanged ? { withdrawByBatch: {} } : {}),
        ...(nurseryChanged ? { destinationFacilityId: undefined, projectId: undefined } : {}),
        ...(purposeChangedAwayFromOther ? { customPurpose: '' } : {}),
        ...(resetPlantingTargets
          ? {
              plantingSiteId: undefined,
              plantingSeasonId: undefined,
              scheduledPlantingDateRequestId: undefined,
              stratumId: undefined,
              substratumId: undefined,
            }
          : {}),
        ...(plantingSeasonChanged ? { scheduledPlantingDateRequestId: undefined } : {}),
        ...(plantingDateChanged ? { stratumId: undefined, substratumId: undefined } : {}),
      };
    });
  }, []);

  const setWithdrawByBatch = useCallback(
    (updater: (prev: Record<number, BatchWithdrawQuantities>) => Record<number, BatchWithdrawQuantities>) => {
      setDraft((prev) => ({ ...prev, withdrawByBatch: updater(prev.withdrawByBatch) }));
    },
    []
  );

  const selectedSpeciesTargetArgs = useMemo(() => {
    if (
      draft.purpose !== NurseryWithdrawalRequestPurposes.OUTPLANT ||
      draft.plantingSeasonId === undefined ||
      draft.stratumId === undefined ||
      draft.substratumId === undefined
    ) {
      return undefined;
    }

    return {
      plantingSeasonId: draft.plantingSeasonId,
      substratumId: draft.substratumId,
    };
  }, [draft.plantingSeasonId, draft.purpose, draft.stratumId, draft.substratumId]);

  // Fetch species targets whenever planting purpose + season + substratum are picked.
  useEffect(() => {
    if (selectedSpeciesTargetArgs) {
      void listSpeciesTargets(selectedSpeciesTargetArgs, true);
    }
  }, [listSpeciesTargets, selectedSpeciesTargetArgs]);

  useEffect(() => {
    if (open && selectedOrganization && draft.plantingSeasonId !== undefined) {
      void listPlantingDateRequests(
        { organizationId: selectedOrganization.id, plantingSeasonId: draft.plantingSeasonId },
        true
      );
    }
  }, [draft.plantingSeasonId, listPlantingDateRequests, open, selectedOrganization]);

  const plantingDates = useMemo<PlantingDateForWithdrawal[]>(() => {
    if (draft.plantingSeasonId === undefined) {
      return [];
    }
    const requestArgs = plantingDateRequestsResult.originalArgs;
    if (requestArgs?.plantingSeasonId !== draft.plantingSeasonId) {
      return [];
    }

    return (plantingDateRequestsResult.currentData ?? []).flatMap((request) => {
      const scheduledDate = findScheduledDateForRequest(scheduledDatesData?.scheduledDates ?? [], request);
      return scheduledDate ? [{ ...request, scheduledPlantingDateId: scheduledDate.scheduledPlantingDateId }] : [];
    });
  }, [draft.plantingSeasonId, plantingDateRequestsResult, scheduledDatesData]);

  const selectedPlantingDate = useMemo(
    () =>
      plantingDates.find(
        (plantingDate) => plantingDate.scheduledPlantingDateId === draft.scheduledPlantingDateRequestId
      ),
    [draft.scheduledPlantingDateRequestId, plantingDates]
  );

  const visibleSpeciesTargets = useMemo(() => {
    if (!selectedSpeciesTargetArgs) {
      return undefined;
    }

    const requestArgs = speciesTargetsResult.originalArgs;
    if (
      requestArgs?.plantingSeasonId !== selectedSpeciesTargetArgs.plantingSeasonId ||
      requestArgs?.substratumId !== selectedSpeciesTargetArgs.substratumId
    ) {
      return undefined;
    }

    return speciesTargetsResult.currentData;
  }, [selectedSpeciesTargetArgs, speciesTargetsResult.currentData, speciesTargetsResult.originalArgs]);

  const handleClose = useCallback(() => {
    setStep(0);
    setDraft(defaultDraft());
    setHasWithdrawn(false);
    onClose();
  }, [defaultDraft, onClose]);

  useEffect(() => {
    // Only when the modal opened with nothing to withdraw. After a withdrawal the batches are
    // refetched, and a batch we just emptied would otherwise toast over the success message.
    // Nothing has been entered yet, so there is no draft to reset.
    if (!open || hasWithdrawn || batchesRequestId !== openingRequestIdRef.current || isFetchingBatches) {
      return;
    }
    // A failed search keeps the previous result, which says nothing about the batches now.
    if (isBatchesSearchError) {
      snackbar.toastError();
      onClose();
    } else if (isBatchesSearchSuccess && searchedBatches && batches?.length === 0) {
      snackbar.toastError(strings.NO_BATCHES_TO_WITHDRAW_FROM);
      onClose();
    }
  }, [
    batches,
    batchesRequestId,
    hasWithdrawn,
    isBatchesSearchError,
    isBatchesSearchSuccess,
    isFetchingBatches,
    onClose,
    open,
    searchedBatches,
    snackbar,
    strings,
  ]);

  // A withdrawal can only be from a single nursery; filter selected batches down
  // to the chosen From: Nursery before showing them anywhere.
  const displayedBatches = useMemo(() => {
    if (!batches) {
      return undefined;
    }
    if (draft.fromFacilityId === undefined) {
      return batches;
    }
    return batches.filter((b) => b.facilityId === draft.fromFacilityId);
  }, [batches, draft.fromFacilityId]);

  const isPlanting = draft.purpose === NurseryWithdrawalRequestPurposes.OUTPLANT;
  const isNurseryTransfer = draft.purpose === NurseryWithdrawalRequestPurposes.NURSERY_TRANSFER;

  const { data: plantingSitesData } = useListPlantingSitesQuery(
    { organizationId: selectedOrganization?.id ?? -1, full: true },
    { skip: !open || !isPlanting || !selectedOrganization }
  );
  const selectedPlantingSite = plantingSitesData?.sites.find((site) => site.id === draft.plantingSiteId);
  const requiresSubstratum = !selectedPlantingSite || !!selectedPlantingSite.strata?.length;

  const showsDestinationSummary = step === 1 && (isPlanting || isNurseryTransfer);

  const projectFilteredBatches = useMemo(() => {
    if (!displayedBatches) {
      return undefined;
    }
    if (draft.projectId === undefined) {
      return displayedBatches;
    }
    return displayedBatches.filter((b) => b.projectId === draft.projectId);
  }, [displayedBatches, draft.projectId]);

  const quantityStepBatches = useMemo(
    () => (isPlanting ? projectFilteredBatches?.filter((b) => b.readyQuantity > 0) : projectFilteredBatches),
    [isPlanting, projectFilteredBatches]
  );

  const selectedNurseryName = useMemo(
    () => displayedBatches?.find((batch) => batch.facilityId === draft.fromFacilityId)?.facilityName,
    [displayedBatches, draft.fromFacilityId]
  );

  // Species summary in the header
  const speciesSummary = useMemo(() => {
    if (!quantityStepBatches) {
      return [];
    }
    const bySpecies = new Map<number, { name: string; batchNumbers: string[] }>();
    quantityStepBatches.forEach((b) => {
      const existing = bySpecies.get(b.speciesId);
      if (existing) {
        existing.batchNumbers.push(b.batchNumber);
      } else {
        bySpecies.set(b.speciesId, {
          name: b.scientificName + (b.commonName ? ` (${b.commonName})` : ''),
          batchNumbers: [b.batchNumber],
        });
      }
    });
    return [...bySpecies.values()];
  }, [quantityStepBatches]);

  // Step 1 validation: purpose-specific destination + withdraw date.
  const canGoNextFromStep1 = useMemo(() => {
    if (!draft.withdrawnDate || draft.fromFacilityId === undefined) {
      return false;
    }
    if (draft.purpose === NurseryWithdrawalRequestPurposes.OTHER && isCustomPurposeTooLong(draft.customPurpose)) {
      return false;
    }
    // A rename in flight hasn't reached the draft yet; moving on would record the old name.
    if (isCustomPurposeBusy) {
      return false;
    }
    if (draft.purpose === NurseryWithdrawalRequestPurposes.OUTPLANT) {
      return (
        draft.plantingSiteId !== undefined &&
        (!requiresSubstratum || (draft.stratumId !== undefined && draft.substratumId !== undefined))
      );
    }
    if (draft.purpose === NurseryWithdrawalRequestPurposes.NURSERY_TRANSFER) {
      return draft.destinationFacilityId !== undefined;
    }
    return true;
  }, [draft, isCustomPurposeBusy, requiresSubstratum]);

  const canGoNextFromStep2 = useMemo(() => {
    if (!quantityStepBatches) {
      return false;
    }
    // The quantities on screen were checked against batches that are being re-read right now.
    // Submitting them would be a withdrawal argued from numbers the server has already moved on
    // from, so hold until the answer lands and the entries are checked against it.
    if (isFetchingBatches) {
      return false;
    }
    let total = 0;
    const fields = withdrawalQuantityFields(isPlanting);
    const overAvailable = quantityStepBatches.some((b) => {
      const quantities = draft.withdrawByBatch[b.batchId];
      if (!quantities) {
        return false;
      }
      return fields.some((field) => {
        const quantity = quantities[field] ?? 0;
        total += quantity;
        return quantity > batchQuantityForField(b, field);
      });
    });
    return total > 0 && !overAvailable;
  }, [draft.withdrawByBatch, isFetchingBatches, isPlanting, quantityStepBatches]);

  const onSubmit = useCallback(async () => {
    if (draft.fromFacilityId === undefined || !quantityStepBatches) {
      return;
    }
    const isOutPlant = draft.purpose === NurseryWithdrawalRequestPurposes.OUTPLANT;
    const isOther = draft.purpose === NurseryWithdrawalRequestPurposes.OTHER;
    const allowedBatchIds = new Set(quantityStepBatches.map((b) => b.batchId));
    const batchWithdrawals = Object.entries(draft.withdrawByBatch)
      .filter(([batchIdStr]) => allowedBatchIds.has(Number(batchIdStr)))
      .map(([batchIdStr, q]) => ({
        batchId: Number(batchIdStr),
        readyQuantityWithdrawn: q.readyQuantityWithdrawn || 0,
        hardeningOffQuantityWithdrawn: isOutPlant ? 0 : q.hardeningOffQuantityWithdrawn || 0,
        activeGrowthQuantityWithdrawn: isOutPlant ? 0 : q.activeGrowthQuantityWithdrawn || 0,
        germinatingQuantityWithdrawn: isOutPlant ? 0 : q.germinatingQuantityWithdrawn || 0,
      }))
      .filter(
        (bw) =>
          bw.readyQuantityWithdrawn +
            bw.hardeningOffQuantityWithdrawn +
            bw.activeGrowthQuantityWithdrawn +
            bw.germinatingQuantityWithdrawn >
          0
      );

    if (batchWithdrawals.length === 0) {
      snackbar.toastError(strings.NO_BATCHES_TO_WITHDRAW_FROM);
      return;
    }

    try {
      const response = await createBatchWithdrawal({
        batchWithdrawals,
        facilityId: draft.fromFacilityId,
        purpose: draft.purpose as Exclude<typeof draft.purpose, 'Undo'>,
        customPurpose: isOther && draft.customPurpose.trim() ? draft.customPurpose.trim() : undefined,
        plantingSiteId: isOutPlant ? draft.plantingSiteId : undefined,
        plantingSeasonId: isOutPlant ? draft.plantingSeasonId : undefined,
        scheduledPlantingDateRequestId: isOutPlant ? draft.scheduledPlantingDateRequestId : undefined,
        substratumId: isOutPlant ? draft.substratumId : undefined,
        destinationFacilityId: isNurseryTransfer ? draft.destinationFacilityId : undefined,
        notes: draft.notes ? draft.notes : undefined,
        withdrawnDate: draft.withdrawnDate,
      }).unwrap();
      markSubmitted();
      // Before the photo uploads: the withdrawal refetches the batches, and one it emptied must not
      // look like an empty selection while the uploads are still running.
      setHasWithdrawn(true);

      if (draft.photos.length > 0 && response?.withdrawal?.id) {
        await Promise.allSettled(
          draft.photos.map((file) =>
            uploadWithdrawalPhoto({ withdrawalId: response.withdrawal.id, body: { file } }).unwrap()
          )
        );
      }

      const numBatches = batchWithdrawals.length;
      const totalWithdrawn = batchWithdrawals.reduce(
        (sum, bw) =>
          sum +
          bw.readyQuantityWithdrawn +
          bw.hardeningOffQuantityWithdrawn +
          bw.activeGrowthQuantityWithdrawn +
          bw.germinatingQuantityWithdrawn,
        0
      );
      trackEvent(MIXPANEL_EVENTS.BATCH_WITHDRAWN, {
        purpose: draft.purpose,
        batch_count: numBatches,
        has_photos: draft.photos.length > 0,
        seedling_count: totalWithdrawn,
        source: 'inventory',
      });
      snackbar.toastSuccess(
        strings.formatString(
          strings.BATCH_WITHDRAW_SUCCESS,
          numBatches,
          (numBatches === 1 ? strings.BATCHES_SINGULAR : strings.BATCHES_PLURAL) as any,
          totalWithdrawn,
          (totalWithdrawn === 1 ? strings.SEEDLINGS_SINGULAR : strings.SEEDLINGS_PLURAL) as any
        ) as string
      );

      const today = getTodaysDateFormatted();
      const drainedABatchToday =
        draft.withdrawnDate === today &&
        batchWithdrawals.some((bw) => {
          const source = quantityStepBatches.find((b) => b.batchId === bw.batchId);
          return (
            source &&
            bw.germinatingQuantityWithdrawn === source.germinatingQuantity &&
            bw.activeGrowthQuantityWithdrawn === source.activeGrowthQuantity &&
            bw.hardeningOffQuantityWithdrawn === source.hardeningOffQuantity &&
            bw.readyQuantityWithdrawn === source.readyQuantity
          );
        });

      if (drainedABatchToday) {
        // Hide the main modal by rendering the empty-batches notice instead;
        // handleClose() runs when the user dismisses that notice.
        setShowEmptyBatchesModal(true);
      } else {
        handleClose();
      }
    } catch (e) {
      snackbar.toastError();
    }
  }, [
    createBatchWithdrawal,
    draft,
    handleClose,
    isNurseryTransfer,
    markSubmitted,
    quantityStepBatches,
    snackbar,
    strings,
    trackEvent,
    uploadWithdrawalPhoto,
  ]);

  const middleButtons: JSX.Element[] = useMemo(() => {
    const cancel = (
      <Button
        key='cancel'
        label={strings.CANCEL}
        onClick={handleClose}
        priority='secondary'
        type='passive'
        disabled={isCreating}
      />
    );
    if (step === 0) {
      return [
        cancel,
        <Button key='next' label={strings.NEXT} onClick={() => setStep(1)} disabled={!canGoNextFromStep1} />,
      ];
    }
    const back = (
      <Button
        key='back'
        label={strings.BACK}
        onClick={() => setStep((s) => (s === 2 ? 1 : 0) as FlowStep)}
        priority='secondary'
        disabled={isCreating}
      />
    );
    if (step === 1) {
      return [
        cancel,
        back,
        <Button key='next' label={strings.NEXT} onClick={() => setStep(2)} disabled={!canGoNextFromStep2} />,
      ];
    }
    return [
      cancel,
      back,
      <Button
        key='withdraw'
        label={strings.WITHDRAW}
        onClick={() => void onSubmit()}
        disabled={isCreating || !canGoNextFromStep2}
      />,
    ];
  }, [step, strings, canGoNextFromStep1, canGoNextFromStep2, handleClose, isCreating, onSubmit]);

  const stepLabels = [strings.PURPOSE, strings.QUANTITIES, strings.PHOTOS];
  // Only the search this opening started can hold the dialog back: until it lands, what is on hand
  // is either nothing or an answer about an earlier opening, and a withdrawal must not be entered
  // against either. A refetch started from elsewhere leaves the dialog alone rather than taking
  // down a half-filled withdrawal; it blocks submission instead, through canGoNextFromStep2.
  const isCheckingBatches =
    open && isFetchingBatches && !hasWithdrawn && batchesRequestId === openingRequestIdRef.current;
  const isLoadingBatches = open && (batches === undefined || isCheckingBatches);

  return (
    <>
      <EmptyBatchesInfoModal
        open={showEmptyBatchesModal}
        onClose={() => {
          setShowEmptyBatchesModal(false);
          handleClose();
        }}
      />
      {isLoadingBatches && <BusySpinner withSkrim={true} />}
      {/* Stay open after withdrawing, even if that emptied the batches, until the user is told. */}
      {batches && (batches.length > 0 || hasWithdrawn) && !isCheckingBatches && !showEmptyBatchesModal && (
        <DialogBox
          open={open}
          onClose={handleClose}
          title={strings.WITHDRAW_FROM_BATCHES}
          size='x-large'
          skrim
          middleButtons={middleButtons}
          scrolled
        >
          <Stepper activeStep={step} sx={{ margin: theme.spacing(1, 0, 3) }}>
            {stepLabels.map((label, index) => (
              <Step key={label}>
                <StepLabel
                  sx={{
                    '.MuiStepIcon-root': {
                      fill: theme.palette.TwClrBgTertiary,
                    },
                    '.MuiStepIcon-root.Mui-active': {
                      fill: theme.palette.TwClrIcnSecondary,
                    },
                    '.MuiStepIcon-root.Mui-completed': {
                      fill: theme.palette.TwClrTxtBrand,
                    },
                    '.MuiStepLabel-label': {
                      fontSize: '14px',
                      fontWeight: 400,
                      color: index === step ? theme.palette.TwClrTxt : theme.palette.TwClrTxtSecondary,
                    },
                  }}
                >
                  {label}
                </StepLabel>
              </Step>
            ))}
          </Stepper>

          <Box
            sx={{
              marginBottom: showsDestinationSummary ? theme.spacing(1) : theme.spacing(3),
              backgroundColor: theme.palette.TwClrBgSecondary,
              padding: theme.spacing(2),
            }}
          >
            {selectedNurseryName && (
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: '110px 1fr',
                  gap: theme.spacing(2),
                  paddingBottom: theme.spacing(1),
                  marginBottom: theme.spacing(1),
                  textAlign: 'left',
                  borderBottom: `1px solid ${theme.palette.TwClrBrdrTertiary}`,
                }}
              >
                <Typography
                  color={theme.palette.TwClrTxtSecondary}
                  sx={{
                    fontSize: '14px',
                  }}
                >
                  {strings.NURSERY}
                </Typography>
                <Typography
                  sx={{
                    fontSize: '14px',
                  }}
                >
                  {selectedNurseryName}
                </Typography>
              </Box>
            )}
            {speciesSummary.map((s, i) => (
              <Box
                key={i}
                sx={{
                  display: 'grid',
                  gridTemplateColumns: '110px 1fr',
                  gap: theme.spacing(2),
                  paddingBottom: i === speciesSummary.length - 1 ? 0 : theme.spacing(1),
                  marginBottom: i === speciesSummary.length - 1 ? 0 : theme.spacing(1),
                  textAlign: 'left',

                  borderBottom:
                    i === speciesSummary.length - 1 ? undefined : `1px solid ${theme.palette.TwClrBrdrTertiary}`,
                }}
              >
                <Box>
                  <Typography
                    color={theme.palette.TwClrTxtSecondary}
                    sx={{
                      fontSize: '14px',
                      paddingBottom: 1,
                    }}
                  >
                    {strings.SPECIES}
                  </Typography>
                  <Typography
                    color={theme.palette.TwClrTxtSecondary}
                    sx={{
                      fontSize: '14px',
                    }}
                  >
                    {strings
                      .formatString(
                        s.batchNumbers.length === 1 ? strings.X_BATCH : strings.X_BATCHES,
                        s.batchNumbers.length
                      )
                      .toString()}
                  </Typography>
                </Box>
                <Box>
                  <Typography
                    sx={{
                      fontSize: '14px',
                      paddingBottom: 1,
                    }}
                  >
                    {s.name}
                  </Typography>
                  <Box
                    sx={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      columnGap: theme.spacing(2),
                      rowGap: theme.spacing(1),
                    }}
                  >
                    {s.batchNumbers.map((batchNumber, batchIndex) => (
                      <Typography
                        key={`${batchNumber}-${batchIndex}`}
                        component='span'
                        sx={{
                          fontSize: '14px',
                        }}
                      >
                        {batchNumber}
                      </Typography>
                    ))}
                  </Box>
                </Box>
              </Box>
            ))}
          </Box>

          {step === 0 && (
            <PurposeAndDestinationStep
              batches={batches}
              contributor={contributor}
              draft={draft}
              plantingDates={plantingDates}
              speciesTargets={visibleSpeciesTargets}
              onChange={updateDraft}
              onCustomPurposeBusyChange={setIsCustomPurposeBusy}
            />
          )}
          {step === 1 && quantityStepBatches && (
            <QuantitiesStep
              batches={quantityStepBatches}
              draft={draft}
              selectedPlantingDate={selectedPlantingDate}
              speciesTargets={visibleSpeciesTargets}
              setWithdrawByBatch={setWithdrawByBatch}
            />
          )}
          {step === 2 && (
            <AddPhotosStep photos={draft.photos} onPhotosChanged={(files) => updateDraft({ photos: files })} />
          )}
        </DialogBox>
      )}
    </>
  );
};

export default BatchWithdrawModal;
