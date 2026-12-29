import { type JSX, useCallback, useMemo, useState } from 'react';

import { Box, Typography, useTheme } from '@mui/material';
import { skipToken } from '@reduxjs/toolkit/query';
import { Stepper } from '@terraware/web-components';
import getDateDisplayValue, { getTodaysDateFormatted, isInTheFuture } from '@terraware/web-components/utils/date';

import DialogBox from 'src/components/common/DialogBox/DialogBox';
import Button from 'src/components/common/button/Button';
import { useTrackEvent } from 'src/hooks/useTrackEvent';
import { useTrackModalAbandonment } from 'src/hooks/useTrackModalAbandonment';
import { AccessionWithdrawalSourcePage, MIXPANEL_EVENTS } from 'src/mixpanelEvents';
import { useLocalization, useOrganization, useUser } from 'src/providers/hooks';
import {
  CreateViabilityTestRequestPayload,
  useCreateNurseryTransferWithdrawalMutation,
  useCreateViabilityTestMutation,
  useCreateWithdrawalMutation,
} from 'src/queries/generated/accessionsV2';
import { useCreateBatchPhotoMutation } from 'src/queries/generated/nurseryBatches';
import { useListOrganizationUsersQuery } from 'src/queries/generated/organizationUsers';
import { User } from 'src/types/User';
import { getAllNurseries, getSeedBank } from 'src/utils/organization';
import useSnackbar from 'src/utils/useSnackbar';
import { useLocationTimeZone } from 'src/utils/useTimeZoneUtils';
import { isCustomPurposeTooLong } from 'src/utils/withdrawalCustomPurposes';

import WithdrawDateWarningModal from '../WithdrawDateWarningModal';
import PhotosStep from './PhotosStep';
import PurposeStep from './PurposeStep';
import QuantitiesStep from './QuantitiesStep';
import { AccessionWithdrawInfo, PHOTOS_ENABLED_PURPOSES, WithdrawDraft, WithdrawQuantity } from './types';
import { estimatedSeedCount, validateRow } from './withdrawCalc';

type WithdrawSeedsFormProps = {
  open: boolean;
  onClose: () => void;
  accessions: AccessionWithdrawInfo[];
  user: User;
  onWithdrawn?: () => void;
  sourcePage?: AccessionWithdrawalSourcePage;
};

type FlowStep = 0 | 1 | 2;

const WithdrawSeedsForm = ({
  open,
  onClose,
  accessions,
  user,
  onWithdrawn,
  sourcePage,
}: WithdrawSeedsFormProps): JSX.Element => {
  const theme = useTheme();
  const { strings } = useLocalization();
  const { selectedOrganization } = useOrganization();
  const { isAllowed } = useUser();
  const snackbar = useSnackbar();
  const trackEvent = useTrackEvent();
  const markSubmitted = useTrackModalAbandonment('accession_withdraw', open);

  const [createWithdrawal] = useCreateWithdrawalMutation();
  const [createNurseryTransferWithdrawal] = useCreateNurseryTransferWithdrawalMutation();
  const [createViabilityTest] = useCreateViabilityTestMutation();
  const [createBatchPhoto] = useCreateBatchPhotoMutation();

  const userCanEdit = isAllowed('EDIT_ACCESSION', { organization: selectedOrganization });
  const isBulk = accessions.length > 1;

  const seedBank = useMemo(
    () =>
      selectedOrganization && accessions[0]?.facilityId
        ? getSeedBank(selectedOrganization, accessions[0].facilityId)
        : undefined,
    [accessions, selectedOrganization]
  );
  const timeZone = useLocationTimeZone().get(seedBank).id;

  const defaultWithdrawByWeight = useMemo(
    () => accessions.every((accession) => accession.remainingQuantity?.units !== 'Seeds') && accessions.length > 0,
    [accessions]
  );

  const hasNurseries = useMemo(
    () => (selectedOrganization ? getAllNurseries(selectedOrganization).length > 0 : false),
    [selectedOrganization]
  );

  const makeDefaultDraft = useCallback(
    (): WithdrawDraft => ({
      purpose: hasNurseries ? 'Nursery' : 'Out-planting',
      customPurpose: '',
      testType: 'Lab',
      withdrawnByUserId: user.id,
      date: getTodaysDateFormatted(timeZone),
      notes: '',
      withdrawByWeight: defaultWithdrawByWeight,
      withdrawByAccession: {},
      photos: [],
    }),
    [defaultWithdrawByWeight, hasNurseries, timeZone, user.id]
  );

  const [draft, setDraft] = useState<WithdrawDraft>(makeDefaultDraft);
  const [step, setStep] = useState<FlowStep>(0);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string | undefined>>({});
  const { currentData: organizationUsersData } = useListOrganizationUsersQuery(selectedOrganization?.id ?? skipToken);
  const users = organizationUsersData?.users;
  const [isCreating, setIsCreating] = useState(false);
  const [showDateWarning, setShowDateWarning] = useState(false);
  const [isCustomPurposeBusy, setIsCustomPurposeBusy] = useState(false);
  // Accessions already withdrawn in a prior (partial) submit are removed from the flow so a
  // retry cannot withdraw them again and decrement their inventory twice.
  const [completedAccessionIds, setCompletedAccessionIds] = useState<Set<number>>(() => new Set());

  const activeAccessions = useMemo(
    () => accessions.filter((accession) => !completedAccessionIds.has(accession.id)),
    [accessions, completedAccessionIds]
  );

  const isNursery = draft.purpose === 'Nursery';
  const isViability = draft.purpose === 'Viability Testing';
  const showPhotosStep = PHOTOS_ENABLED_PURPOSES.includes(draft.purpose);

  const updateDraft = useCallback((next: Partial<WithdrawDraft>) => {
    setDraft((prev) => {
      const purposeChanged = 'purpose' in next && next.purpose !== prev.purpose;
      const leavingNursery = purposeChanged && prev.purpose === 'Nursery' && next.purpose !== 'Nursery';
      const leavingOther = purposeChanged && next.purpose !== 'Other';
      return {
        ...prev,
        ...next,
        ...(leavingNursery ? { destinationFacilityId: undefined, batchId: undefined, readyByDate: undefined } : {}),
        ...(leavingOther ? { customPurpose: '' } : {}),
      };
    });
  }, []);

  const onChangeWithdrawBy = useCallback((byWeight: boolean) => {
    // Units differ between count and weight, so drop entered quantities on a mode switch.
    setDraft((prev) => ({ ...prev, withdrawByWeight: byWeight, withdrawByAccession: {} }));
  }, []);

  const setRow = useCallback((accessionId: number, quantity: WithdrawQuantity) => {
    setDraft((prev) => ({
      ...prev,
      withdrawByAccession: { ...prev.withdrawByAccession, [accessionId]: quantity },
    }));
  }, []);

  const setAllRows = useCallback((rows: Record<number, WithdrawQuantity>) => {
    setDraft((prev) => ({ ...prev, withdrawByAccession: rows }));
  }, []);

  const validateDate = useCallback(
    (id: string, value?: unknown): boolean => {
      if (!value) {
        if (id === 'date') {
          setFieldErrors((prev) => ({ ...prev, date: strings.REQUIRED_FIELD }));
          return false;
        }
        setFieldErrors((prev) => ({ ...prev, [id]: '' }));
        return true;
      }
      if (isNaN(new Date(value as string).getTime())) {
        setFieldErrors((prev) => ({ ...prev, [id]: strings.INVALID_DATE }));
        return false;
      }
      if (id === 'date' && isInTheFuture(value as string, timeZone)) {
        setFieldErrors((prev) => ({ ...prev, date: strings.NO_FUTURE_DATES }));
        return false;
      }
      setFieldErrors((prev) => ({ ...prev, [id]: '' }));
      return true;
    },
    [strings, timeZone]
  );

  const onChangeDate = useCallback(
    (id: 'date' | 'readyByDate', value: unknown) => {
      const dateString = value ? getDateDisplayValue((value as Date).getTime(), timeZone) : null;
      if (validateDate(id, value)) {
        updateDraft({ [id]: dateString ?? undefined });
      }
    },
    [timeZone, updateDraft, validateDate]
  );

  const handleClose = useCallback(() => {
    setStep(0);
    setDraft(makeDefaultDraft());
    setFieldErrors({});
    onClose();
  }, [makeDefaultDraft, onClose]);

  // Rows the user has entered any amount for (including an invalid 0/negative). Blank rows are
  // optional, but a populated row must pass validation before the form can be submitted.
  const populatedRows = useMemo(
    () =>
      activeAccessions
        .map((accession) => ({ accession, quantity: draft.withdrawByAccession[accession.id] }))
        .filter(({ quantity }) => quantity?.value !== undefined),
    [activeAccessions, draft.withdrawByAccession]
  );

  // The rows that will actually be withdrawn (a positive amount).
  const rowsToWithdraw = useMemo(
    () => populatedRows.filter(({ quantity }) => (quantity?.value ?? 0) > 0),
    [populatedRows]
  );

  const quantitiesValid = useMemo(() => {
    if (rowsToWithdraw.length === 0) {
      return false;
    }
    if (isViability && rowsToWithdraw.length !== 1) {
      return false;
    }
    // Validate every populated row, not just the ones being withdrawn, so a visibly-invalid entry
    // (0, negative, over-remaining, missing subset) blocks submission instead of being ignored.
    return populatedRows.every(
      ({ accession, quantity }) =>
        validateRow(accession, draft.purpose, draft.withdrawByWeight, quantity?.value, quantity?.units ?? 'Grams') ===
        ''
    );
  }, [draft.purpose, draft.withdrawByWeight, isViability, populatedRows, rowsToWithdraw.length]);

  const canGoNextFromStep1 = useMemo(() => {
    if (!draft.date || fieldErrors.date) {
      return false;
    }
    if (draft.purpose === 'Other' && isCustomPurposeTooLong(draft.customPurpose)) {
      return false;
    }
    // A rename in flight hasn't reached the draft yet; moving on would record the old name.
    if (isCustomPurposeBusy) {
      return false;
    }
    if (isNursery) {
      return draft.destinationFacilityId !== undefined && !fieldErrors.readyByDate && !fieldErrors.inventoryBatch;
    }
    if (isViability) {
      return !!draft.testType;
    }
    return true;
  }, [
    draft.customPurpose,
    draft.date,
    draft.destinationFacilityId,
    draft.purpose,
    draft.testType,
    fieldErrors.date,
    fieldErrors.inventoryBatch,
    fieldErrors.readyByDate,
    isCustomPurposeBusy,
    isNursery,
    isViability,
  ]);

  const seedCountFor = useCallback(
    (accession: AccessionWithdrawInfo, quantity?: WithdrawQuantity) =>
      estimatedSeedCount(accession, draft.withdrawByWeight, quantity?.value, quantity?.units ?? 'Grams'),
    [draft.withdrawByWeight]
  );

  // Each submit helper returns the ids of the accessions it successfully withdrew.
  const submitNursery = useCallback(async () => {
    const succeeded: number[] = [];
    let batchId = draft.batchId;
    for (const { accession, quantity } of rowsToWithdraw) {
      try {
        const response = await createNurseryTransferWithdrawal({
          accessionId: accession.id,
          createNurseryTransferRequestPayload: {
            destinationFacilityId: draft.destinationFacilityId as number,
            batchId,
            germinatingQuantity: seedCountFor(accession, quantity),
            activeGrowthQuantity: 0,
            readyQuantity: 0,
            hardeningOffQuantity: 0,
            date: draft.date,
            readyByDate: draft.readyByDate || undefined,
            notes: draft.notes || undefined,
            withdrawnByUserId: draft.withdrawnByUserId,
          },
        }).unwrap();
        if (batchId === undefined) {
          batchId = Number(response.batch.id);
          // Persist the created batch so that, if a later transfer fails, a retry reuses this batch
          // instead of creating a second one for the same species.
          const createdBatchId = batchId;
          setDraft((prev) => ({ ...prev, batchId: createdBatchId }));
        }
        succeeded.push(accession.id);
      } catch {
        // The loop threads the batch id forward, so it is order-dependent: stop here and leave
        // every remaining (unattempted) accession pending so onSubmit reports and retries them.
        break;
      }
    }

    const photoResults =
      batchId === undefined
        ? []
        : await Promise.allSettled(draft.photos.map((file) => createBatchPhoto({ batchId, body: { file } }).unwrap()));
    const failedPhotoCount = photoResults.filter((result) => result.status === 'rejected').length;

    return { succeeded, failedPhotoCount };
  }, [createBatchPhoto, createNurseryTransferWithdrawal, draft, rowsToWithdraw, seedCountFor]);

  const submitWithdrawal = useCallback(async (): Promise<number[]> => {
    const results = await Promise.allSettled(
      rowsToWithdraw.map(({ accession, quantity }) =>
        createWithdrawal({
          accessionId: accession.id,
          createWithdrawalRequestPayload: {
            date: draft.date,
            notes: draft.notes || undefined,
            purpose: draft.purpose,
            customPurpose:
              draft.purpose === 'Other' && draft.customPurpose.trim() ? draft.customPurpose.trim() : undefined,
            withdrawnByUserId: draft.withdrawnByUserId,
            withdrawnQuantity: {
              quantity: quantity?.value ?? 0,
              units: draft.withdrawByWeight ? (quantity?.units ?? 'Grams') : 'Seeds',
            },
          },
        }).unwrap()
      )
    );
    return results
      .map((result, index) => (result.status === 'fulfilled' ? rowsToWithdraw[index].accession.id : null))
      .filter((value): value is number => value !== null);
  }, [createWithdrawal, draft, rowsToWithdraw]);

  const submitViabilityTest = useCallback(async (): Promise<number[]> => {
    const { accession, quantity } = rowsToWithdraw[0];
    const payload: CreateViabilityTestRequestPayload = {
      testType: (draft.testType ?? 'Lab') as CreateViabilityTestRequestPayload['testType'],
      substrate: draft.substrate as CreateViabilityTestRequestPayload['substrate'],
      treatment: draft.treatment as CreateViabilityTestRequestPayload['treatment'],
      seedsTested: seedCountFor(accession, quantity),
      startDate: draft.date,
      withdrawnByUserId: draft.withdrawnByUserId,
    };
    try {
      await createViabilityTest({ accessionId: accession.id, createViabilityTestRequestPayload: payload }).unwrap();
      return [accession.id];
    } catch {
      return [];
    }
  }, [createViabilityTest, draft, rowsToWithdraw, seedCountFor]);

  const onSubmit = useCallback(async () => {
    if (!quantitiesValid) {
      return;
    }
    setIsCreating(true);
    try {
      let succeededIds: number[];
      let failedPhotoCount = 0;
      if (isNursery) {
        ({ succeeded: succeededIds, failedPhotoCount } = await submitNursery());
      } else if (isViability) {
        succeededIds = await submitViabilityTest();
      } else {
        succeededIds = await submitWithdrawal();
      }

      // Anything requested but not confirmed succeeded (an outright failure, or a nursery row the
      // ordered loop never reached) is a failure the user must see and can retry.
      const succeeded = new Set(succeededIds);
      const failed = rowsToWithdraw
        .filter(({ accession }) => !succeeded.has(accession.id))
        .map(({ accession }) => accession.accessionNumber);

      if (failed.length === 0) {
        // Report the estimated number of seeds withdrawn (matching the previous flow), not the
        // number of accessions, so withdrawal analytics keep their meaning.
        const withdrawnSeeds = rowsToWithdraw.reduce(
          (sum, { accession, quantity }) => sum + seedCountFor(accession, quantity),
          0
        );
        trackEvent(MIXPANEL_EVENTS.ACCESSION_WITHDRAWN, {
          purpose: draft.purpose,
          quantity: withdrawnSeeds,
          ...(sourcePage ? { source_page: sourcePage } : {}),
        });
        markSubmitted();
        if (failedPhotoCount > 0) {
          snackbar.toastWarning(
            strings
              .formatString(
                failedPhotoCount === 1
                  ? strings.SEEDS_WITHDRAWN_PHOTO_NOT_UPLOADED
                  : strings.SEEDS_WITHDRAWN_PHOTOS_NOT_UPLOADED,
                failedPhotoCount
              )
              .toString()
          );
        } else {
          snackbar.toastSuccess(strings.ACCESSION_WITHDRAW_SUCCESS);
        }
        onWithdrawn?.();
        handleClose();
      } else {
        trackEvent(MIXPANEL_EVENTS.SAVE_FAILED, { entity_type: 'accession_withdrawal' });
        snackbar.toastError(strings.formatString(strings.WITHDRAW_PARTIAL_FAILURE, failed.join(', ')).toString());
        // Remove the accessions that did succeed from the flow entirely (and drop their entered
        // amounts) so the user cannot withdraw them a second time on retry.
        if (succeededIds.length > 0) {
          onWithdrawn?.();
          setCompletedAccessionIds((prev) => new Set([...prev, ...succeededIds]));
          setDraft((prev) => {
            const withdrawByAccession = { ...prev.withdrawByAccession };
            succeededIds.forEach((id) => delete withdrawByAccession[id]);
            return { ...prev, withdrawByAccession };
          });
        }
        setStep(1);
      }
    } finally {
      setIsCreating(false);
    }
  }, [
    draft.purpose,
    handleClose,
    isNursery,
    isViability,
    markSubmitted,
    onWithdrawn,
    quantitiesValid,
    rowsToWithdraw,
    seedCountFor,
    snackbar,
    sourcePage,
    strings,
    submitNursery,
    submitViabilityTest,
    submitWithdrawal,
    trackEvent,
  ]);

  const handleWithdrawClick = useCallback(() => {
    // Warn if the withdrawal date predates the received date of any accession being withdrawn.
    const withdrawalDate = draft.date ? new Date(draft.date) : undefined;
    const predatesReceived =
      withdrawalDate !== undefined &&
      rowsToWithdraw.some(
        ({ accession }) => accession.receivedDate && withdrawalDate < new Date(accession.receivedDate)
      );
    if (predatesReceived) {
      setShowDateWarning(true);
      return;
    }
    void onSubmit();
  }, [draft.date, onSubmit, rowsToWithdraw]);

  const lastStep: FlowStep = showPhotosStep ? 2 : 1;

  const middleButtons = useMemo(() => {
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
    const back = (
      <Button
        key='back'
        label={strings.BACK}
        onClick={() => setStep((s) => (s - 1) as FlowStep)}
        priority='secondary'
        disabled={isCreating}
      />
    );
    const withdraw = (
      <Button
        key='withdraw'
        label={strings.WITHDRAW}
        onClick={handleWithdrawClick}
        disabled={isCreating || !quantitiesValid}
      />
    );

    if (step === 0) {
      // Step 0 (Purpose) is never the last step: the flow always has at least Quantities after it.
      return [
        cancel,
        <Button key='next' label={strings.NEXT} onClick={() => setStep(1)} disabled={!canGoNextFromStep1} />,
      ];
    }
    if (step < lastStep) {
      return [
        cancel,
        back,
        <Button
          key='next'
          label={strings.NEXT}
          onClick={() => setStep((s) => (s + 1) as FlowStep)}
          disabled={step === 1 && !quantitiesValid}
        />,
      ];
    }
    return [cancel, back, withdraw];
  }, [canGoNextFromStep1, handleClose, handleWithdrawClick, isCreating, lastStep, quantitiesValid, step, strings]);

  const stepLabels = showPhotosStep
    ? [strings.PURPOSE, strings.QUANTITIES, strings.PHOTOS]
    : [strings.PURPOSE, strings.QUANTITIES];

  const speciesName = useMemo(() => {
    const first = activeAccessions[0];
    if (!first) {
      return '';
    }
    return first.commonName ? `${first.scientificName} (${first.commonName})` : first.scientificName;
  }, [activeAccessions]);

  return (
    <>
      {showDateWarning && (
        <WithdrawDateWarningModal
          onClose={() => setShowDateWarning(false)}
          onContinue={() => {
            setShowDateWarning(false);
            void onSubmit();
          }}
        />
      )}
      <DialogBox
        open={open}
        onClose={handleClose}
        title={strings.WITHDRAW_SEEDS}
        size='x-large'
        middleButtons={middleButtons}
        scrolled
      >
        <Stepper activeStep={step} steps={stepLabels} sx={{ margin: theme.spacing(1, 0, 3) }} />

        <Box
          sx={{
            marginBottom: theme.spacing(3),
            display: 'grid',
            gridTemplateColumns: '110px 1fr',
            gap: theme.spacing(2),
            textAlign: 'left',
            backgroundColor: theme.palette.TwClrBgSecondary,
            padding: theme.spacing(2),
          }}
        >
          <Typography color={theme.palette.TwClrTxtSecondary} sx={{ fontSize: '14px' }}>
            {strings.SPECIES}
          </Typography>
          <Typography sx={{ fontSize: '14px' }}>{speciesName}</Typography>
          <Typography color={theme.palette.TwClrTxtSecondary} sx={{ fontSize: '14px' }}>
            {strings
              .formatString(
                activeAccessions.length === 1 ? strings.X_ACCESSION : strings.X_ACCESSIONS,
                activeAccessions.length
              )
              .toString()}
          </Typography>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', columnGap: theme.spacing(2), rowGap: theme.spacing(1) }}>
            {activeAccessions.map((accession) => (
              <Typography key={accession.id} component='span' sx={{ fontSize: '14px' }}>
                {accession.accessionNumber}
              </Typography>
            ))}
          </Box>
        </Box>

        {step === 0 && (
          <PurposeStep
            accessions={activeAccessions}
            isBulk={isBulk}
            draft={draft}
            onChange={updateDraft}
            fieldErrors={fieldErrors}
            setFieldError={(id, error) => setFieldErrors((prev) => ({ ...prev, [id]: error }))}
            onChangeDate={onChangeDate}
            onCustomPurposeBusyChange={setIsCustomPurposeBusy}
            timeZone={timeZone}
            users={users}
            userCanEdit={userCanEdit}
          />
        )}
        {step === 1 && (
          <QuantitiesStep
            accessions={activeAccessions}
            purpose={draft.purpose}
            withdrawByWeight={draft.withdrawByWeight}
            withdrawByAccession={draft.withdrawByAccession}
            onChangeWithdrawBy={onChangeWithdrawBy}
            setRow={setRow}
            setAllRows={setAllRows}
          />
        )}
        {step === 2 && showPhotosStep && (
          <PhotosStep photos={draft.photos} onPhotosChanged={(files) => updateDraft({ photos: files })} />
        )}
      </DialogBox>
    </>
  );
};

export default WithdrawSeedsForm;
