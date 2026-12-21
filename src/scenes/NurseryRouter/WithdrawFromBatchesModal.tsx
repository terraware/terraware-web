import { type JSX, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { Box, Step, StepLabel, Stepper, Tooltip, Typography, useTheme } from '@mui/material';
import { Dropdown, DropdownItem, Icon } from '@terraware/web-components';
import { DateTime } from 'luxon';

import ProjectsDropdown from 'src/components/ProjectsDropdown';
import DatePicker from 'src/components/common/DatePicker';
import DialogBox from 'src/components/common/DialogBox/DialogBox';
import SelectPhotos from 'src/components/common/Photos/SelectPhotos';
import Button from 'src/components/common/button/Button';
import { useProjects } from 'src/hooks/useProjects';
import { useTrackEvent } from 'src/hooks/useTrackEvent';
import { useTrackModalAbandonment } from 'src/hooks/useTrackModalAbandonment';
import { MIXPANEL_EVENTS } from 'src/mixpanelEvents';
import { useLocalization, useOrganization } from 'src/providers';
import {
  useCreateBatchWithdrawalMutation,
  useUploadWithdrawalPhotoMutation,
} from 'src/queries/generated/nurseryWithdrawals';
import { useGetScheduledPlantingDatesQuery } from 'src/queries/generated/plantingSeasons';
import {
  BatchForWithdraw,
  useLazyListBatchesForWithdrawQuery,
  useListBatchesForWithdrawQuery,
} from 'src/queries/search/batchesForWithdraw';
import { PlantingDateRequestRow } from 'src/queries/search/plantingDateRequests';
import strings from 'src/strings';
import { Project } from 'src/types/Project';
import { getMediumDate } from 'src/utils/dateFormatter';
import { findScheduledDateForRequest } from 'src/utils/plantingDates';
import useSnackbar from 'src/utils/useSnackbar';

import NurserySummaryRow from './NurserySummaryRow';
import RequestSpeciesBox from './RequestSpeciesBox';

type WithdrawFromBatchesModalProps = {
  open: boolean;
  onClose: () => void;
  request: PlantingDateRequestRow;
  plantingSiteId: number;
  plantingSeasonId: number;
};

type FlowStep = 0 | 1 | 2;

const WithdrawFromBatchesModal = ({
  open,
  onClose,
  request,
  plantingSiteId,
  plantingSeasonId,
}: WithdrawFromBatchesModalProps): JSX.Element => {
  const theme = useTheme();
  const { activeLocale } = useLocalization();
  const snackbar = useSnackbar();
  const trackEvent = useTrackEvent();
  const markSubmitted = useTrackModalAbandonment('planting_date_withdraw', open);
  const { selectedOrganization } = useOrganization();
  const { availableProjects: projects } = useProjects();

  const [step, setStep] = useState<FlowStep>(0);
  const [facilityId, setFacilityId] = useState<number | undefined>(undefined);
  const [projectId, setProjectId] = useState<number | undefined>(undefined);
  const [withdrawDate, setWithdrawDate] = useState<string>(DateTime.local().toISODate() ?? '');
  // Keyed by `${batchId}-${substratumId}` so the same batch can be split across substrata.
  const [withdrawByBatchSubstratum, setWithdrawByBatchSubstratum] = useState<Record<string, number>>({});
  const [photoFiles, setPhotoFiles] = useState<File[]>([]);

  const cellKey = (batchId: number, substratumId: number) => `${batchId}-${substratumId}`;

  const [listBatches, { currentData: batches }] = useLazyListBatchesForWithdrawQuery();
  const [createBatchWithdrawal, { isLoading: isSaving }] = useCreateBatchWithdrawalMutation();
  const [uploadWithdrawalPhotos] = useUploadWithdrawalPhotoMutation();
  const { data: scheduledDatesData } = useGetScheduledPlantingDatesQuery(plantingSeasonId, { skip: !open });

  const speciesIds = useMemo(() => request.species.map((s) => s.speciesId), [request.species]);
  const organizationId = selectedOrganization?.id;

  const { currentData: batchesForNurseryOptions, isFetching: isFetchingNurseryOptions } =
    useListBatchesForWithdrawQuery(
      { organizationId: organizationId ?? 0, speciesIds },
      { skip: !open || !organizationId || speciesIds.length === 0 }
    );

  const nurseryOptions = useMemo<DropdownItem[]>(() => {
    const nurseryIdsWithReadyPlants = new Set(
      (batchesForNurseryOptions ?? []).filter((batch) => batch.readyQuantity > 0).map((batch) => batch.facilityId)
    );
    const nurseries = (selectedOrganization?.facilities ?? []).filter(
      (f) => f.type === 'Nursery' && nurseryIdsWithReadyPlants.has(f.id)
    );
    return nurseries.map((f) => ({ label: f.name, value: f.id }));
  }, [batchesForNurseryOptions, selectedOrganization]);

  const handleFacilityChange = useCallback((id: number | undefined) => {
    setFacilityId(id);
    setProjectId(undefined);
    setWithdrawByBatchSubstratum({});
  }, []);

  const handleProjectChange = useCallback((id: number | undefined) => {
    setProjectId(id);
    setWithdrawByBatchSubstratum({});
  }, []);

  useEffect(() => {
    if (facilityId && organizationId && speciesIds.length > 0) {
      void listBatches({ organizationId, facilityId, speciesIds }, true);
    }
  }, [facilityId, organizationId, speciesIds, listBatches]);

  useEffect(() => {
    if (facilityId === undefined || isFetchingNurseryOptions) {
      return;
    }

    if (!nurseryOptions.some((option) => Number(option.value) === facilityId)) {
      handleFacilityChange(undefined);
    }
  }, [facilityId, handleFacilityChange, isFetchingNurseryOptions, nurseryOptions]);

  const availableProjectsForBatches = useMemo<Project[] | undefined>(
    () =>
      projects?.filter((project: Project) =>
        (batchesForNurseryOptions ?? []).some(
          (batch) =>
            batch.readyQuantity > 0 &&
            batch.projectId === project.id &&
            (facilityId === undefined || batch.facilityId === facilityId)
        )
      ),
    [batchesForNurseryOptions, facilityId, projects]
  );

  useEffect(() => {
    if (
      projectId !== undefined &&
      availableProjectsForBatches &&
      !availableProjectsForBatches.some((project) => project.id === projectId)
    ) {
      handleProjectChange(undefined);
    }
  }, [availableProjectsForBatches, handleProjectChange, projectId]);

  const readyBatches = useMemo(
    () =>
      (batches ?? []).filter(
        (batch) =>
          batch.readyQuantity > 0 &&
          (facilityId === undefined || batch.facilityId === facilityId) &&
          (projectId === undefined || batch.projectId === projectId)
      ),
    [batches, facilityId, projectId]
  );

  const readyBySpecies = useMemo(() => {
    const map = new Map<number, number>();
    readyBatches.forEach((b) => {
      map.set(b.speciesId, (map.get(b.speciesId) ?? 0) + b.readyQuantity);
    });
    return map;
  }, [readyBatches]);

  const batchesBySpecies = useMemo(() => {
    const map = new Map<number, BatchForWithdraw[]>();
    readyBatches.forEach((b) => {
      const existing = map.get(b.speciesId) ?? [];
      existing.push(b);
      map.set(b.speciesId, existing);
    });
    return map;
  }, [readyBatches]);

  const totalWithdrawing = useMemo(
    () => Object.values(withdrawByBatchSubstratum).reduce((sum, v) => sum + (Number.isFinite(v) ? v : 0), 0),
    [withdrawByBatchSubstratum]
  );

  // Sum per batch across all substrata so we can compare against the batch's readyQuantity.
  const totalByBatch = useMemo(() => {
    const map = new Map<number, number>();
    Object.entries(withdrawByBatchSubstratum).forEach(([key, qty]) => {
      const batchId = Number(key.split('-')[0]);
      map.set(batchId, (map.get(batchId) ?? 0) + (Number.isFinite(qty) ? qty : 0));
    });
    return map;
  }, [withdrawByBatchSubstratum]);

  const anyOverReady = useMemo(
    () => readyBatches.some((b) => (totalByBatch.get(b.batchId) ?? 0) > b.readyQuantity),
    [readyBatches, totalByBatch]
  );

  const canGoNextFromStep1 = facilityId !== undefined && !!withdrawDate;
  const canGoNextFromStep2 = totalWithdrawing > 0 && !anyOverReady;

  const scheduledPlantingDateId = useMemo(
    () => findScheduledDateForRequest(scheduledDatesData?.scheduledDates ?? [], request)?.scheduledPlantingDateId,
    [request, scheduledDatesData]
  );

  // What has been saved so far, across attempts, so a retry after a partial failure still reports
  // the whole withdrawal and attaches photos to the same withdrawal when it succeeds.
  const savedRef = useRef<{ batchIds: Set<number>; total: number; firstWithdrawalId?: number }>({
    batchIds: new Set<number>(),
    total: 0,
  });

  const handleClose = useCallback(() => {
    setStep(0);
    setFacilityId(undefined);
    setProjectId(undefined);
    setWithdrawDate(DateTime.local().toISODate() ?? '');
    setWithdrawByBatchSubstratum({});
    setPhotoFiles([]);
    savedRef.current = { batchIds: new Set<number>(), total: 0 };
    onClose();
  }, [onClose]);

  const onSubmit = useCallback(async () => {
    if (!facilityId || scheduledPlantingDateId === undefined) {
      snackbar.toastError();
      return;
    }
    try {
      // Group draft quantities by substratum: one withdrawal per substratum.
      const bySubstratum = new Map<number, { batchId: number; quantity: number }[]>();
      Object.entries(withdrawByBatchSubstratum).forEach(([key, quantity]) => {
        if (quantity <= 0) {
          return;
        }
        const [batchIdStr, substratumIdStr] = key.split('-');
        const batchId = Number(batchIdStr);
        const substratumId = Number(substratumIdStr);
        const existing = bySubstratum.get(substratumId) ?? [];
        existing.push({ batchId, quantity });
        bySubstratum.set(substratumId, existing);
      });

      for (const [substratumId, entries] of bySubstratum.entries()) {
        const response = await createBatchWithdrawal({
          batchWithdrawals: entries.map((e) => ({
            batchId: e.batchId,
            readyQuantityWithdrawn: e.quantity,
            germinatingQuantityWithdrawn: 0,
            activeGrowthQuantityWithdrawn: 0,
          })),
          facilityId,
          purpose: 'Out Plant',
          plantingSiteId,
          plantingSeasonId,
          substratumId,
          scheduledPlantingDateRequestId: scheduledPlantingDateId,
          withdrawnDate: withdrawDate,
        }).unwrap();
        savedRef.current.firstWithdrawalId ??= response?.withdrawal?.id;
        markSubmitted();

        // Saved, so a retry after a later substratum fails must not send these again.
        entries.forEach((e) => {
          savedRef.current.batchIds.add(e.batchId);
          savedRef.current.total += e.quantity;
        });
        setWithdrawByBatchSubstratum((prev) => {
          const next = { ...prev };
          entries.forEach((e) => delete next[cellKey(e.batchId, substratumId)]);
          return next;
        });
      }

      // Attach photos to the first withdrawal we created. The withdrawals are already saved, so a
      // failed upload must not keep the modal open for a retry that would withdraw them again.
      const { firstWithdrawalId } = savedRef.current;
      if (photoFiles.length > 0 && firstWithdrawalId !== undefined) {
        await Promise.allSettled(
          photoFiles.map((file) =>
            uploadWithdrawalPhotos({
              withdrawalId: firstWithdrawalId,
              body: { file },
            }).unwrap()
          )
        );
      }

      const numBatches = savedRef.current.batchIds.size;
      const { total } = savedRef.current;
      trackEvent(MIXPANEL_EVENTS.BATCH_WITHDRAWN, {
        purpose: 'Out Plant',
        batch_count: numBatches,
        has_photos: photoFiles.length > 0,
        seedling_count: total,
        source: 'planting_date_request',
      });
      snackbar.toastSuccess(
        strings
          .formatString(
            strings.BATCH_WITHDRAW_SUCCESS,
            String(numBatches),
            numBatches === 1 ? strings.BATCHES_SINGULAR : strings.BATCHES_PLURAL,
            String(total),
            total === 1 ? strings.SEEDLINGS_SINGULAR : strings.SEEDLINGS_PLURAL
          )
          .toString()
      );
      handleClose();
    } catch (e) {
      if (savedRef.current.total > 0) {
        snackbar.toastError(strings.WITHDRAWAL_PARTIALLY_SAVED);
      } else {
        snackbar.toastError();
      }
    }
  }, [
    createBatchWithdrawal,
    facilityId,
    handleClose,
    markSubmitted,
    photoFiles,
    plantingSeasonId,
    plantingSiteId,
    scheduledPlantingDateId,
    snackbar,
    trackEvent,
    uploadWithdrawalPhotos,
    withdrawByBatchSubstratum,
    withdrawDate,
  ]);

  const middleButtons: JSX.Element[] = useMemo(() => {
    const cancelButton = (
      <Button
        key='cancel'
        label={strings.CANCEL}
        onClick={handleClose}
        priority='secondary'
        type='passive'
        disabled={isSaving}
      />
    );
    if (step === 0) {
      return [
        cancelButton,
        <Button key='next' label={strings.NEXT} onClick={() => setStep(1)} disabled={!canGoNextFromStep1} />,
      ];
    }
    const backButton = (
      <Button
        key='back'
        label={strings.BACK}
        onClick={() => setStep((s) => (s === 2 ? 1 : 0) as FlowStep)}
        priority='secondary'
        disabled={isSaving}
      />
    );
    if (step === 1) {
      return [
        cancelButton,
        backButton,
        <Button key='next' label={strings.NEXT} onClick={() => setStep(2)} disabled={!canGoNextFromStep2} />,
      ];
    }
    return [
      cancelButton,
      backButton,
      <Button
        key='withdraw'
        label={strings.WITHDRAW}
        onClick={() => void onSubmit()}
        disabled={isSaving || !canGoNextFromStep2 || scheduledPlantingDateId === undefined}
      />,
    ];
  }, [handleClose, isSaving, step, canGoNextFromStep2, canGoNextFromStep1, onSubmit, scheduledPlantingDateId]);

  const stepLabels = [strings.PURPOSE, strings.QUANTITIES, strings.PHOTOS];
  const stratumNames = [...new Set(request.substrata.map((substratum) => substratum.stratumName))].join(', ');
  const substratumNames = [...new Set(request.substrata.map((substratum) => substratum.substratumName))].join(', ');
  const plantingDetails = [
    { label: strings.PLANTING_SITE, value: request.plantingSiteName },
    { label: strings.STRATA, value: stratumNames },
    { label: strings.SUBSTRATA, value: substratumNames },
    { label: strings.PLANTING_SEASON, value: request.plantingSeasonName },
    { label: strings.PLANTING_DATE, value: getMediumDate(request.date, activeLocale) },
  ];

  return (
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
                '.MuiStepIcon-root.Mui-active, .MuiStepIcon-root.Mui-completed': {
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
          display: 'grid',
          gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
          columnGap: theme.spacing(3),
          rowGap: theme.spacing(2),
          marginBottom: theme.spacing(3),
          paddingLeft: theme.spacing(2),
          textAlign: 'left',
        }}
      >
        {plantingDetails.map(({ label, value }) => (
          <Box key={label}>
            <Typography
              color={theme.palette.TwClrTxtSecondary}
              sx={{
                fontSize: '14px',
              }}
            >
              {label}
            </Typography>
            <Typography
              sx={{
                fontSize: '14px',
              }}
            >
              {value}
            </Typography>
          </Box>
        ))}
      </Box>

      {step === 0 && (
        <Step1Content
          facilityId={facilityId}
          setFacilityId={handleFacilityChange}
          projectId={projectId}
          setProjectId={handleProjectChange}
          withdrawDate={withdrawDate}
          setWithdrawDate={setWithdrawDate}
          nurseryOptions={nurseryOptions}
          isFetchingNurseryOptions={isFetchingNurseryOptions}
          projectOptions={availableProjectsForBatches}
          requestSpecies={request.species}
          readyBySpecies={readyBySpecies}
        />
      )}
      {step === 1 && (
        <Step2Content
          substrata={request.substrata}
          batchesBySpecies={batchesBySpecies}
          withdrawByBatchSubstratum={withdrawByBatchSubstratum}
          totalByBatch={totalByBatch}
          setWithdrawByBatchSubstratum={setWithdrawByBatchSubstratum}
          cellKey={cellKey}
        />
      )}
      {step === 2 && (
        <Box>
          <SelectPhotos onPhotosChanged={setPhotoFiles} multipleSelection />
        </Box>
      )}
    </DialogBox>
  );
};

type Step1ContentProps = {
  facilityId: number | undefined;
  setFacilityId: (id: number | undefined) => void;
  projectId: number | undefined;
  setProjectId: (id: number | undefined) => void;
  withdrawDate: string;
  setWithdrawDate: (date: string) => void;
  nurseryOptions: DropdownItem[];
  isFetchingNurseryOptions: boolean;
  projectOptions?: Project[];
  requestSpecies: PlantingDateRequestRow['species'];
  readyBySpecies: Map<number, number>;
};

const Step1Content = ({
  facilityId,
  setFacilityId,
  projectId,
  setProjectId,
  withdrawDate,
  setWithdrawDate,
  nurseryOptions,
  isFetchingNurseryOptions,
  projectOptions,
  requestSpecies,
  readyBySpecies,
}: Step1ContentProps): JSX.Element => {
  const theme = useTheme();
  const { activeLocale } = useLocalization();
  const sortedRequestSpecies = useMemo(
    () =>
      requestSpecies
        .filter((species) => species.requestedQuantity > 0)
        .sort(
          (first, second) =>
            first.scientificName.localeCompare(second.scientificName, activeLocale || undefined) ||
            first.speciesId - second.speciesId
        ),
    [activeLocale, requestSpecies]
  );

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
          maxWidth: '320px',
        }}
      >
        <DatePicker
          id='withdraw-date'
          label={strings.WITHDRAW_DATE_REQUIRED}
          value={withdrawDate}
          onDateChange={(value?: DateTime) => setWithdrawDate(value?.toISODate() ?? '')}
          aria-label='withdraw-date'
          sx={{ textAlign: 'left' }}
        />
      </Box>
      <Box
        sx={{
          display: 'flex',
          gap: theme.spacing(2),
          flexWrap: 'wrap',
        }}
      >
        <Box
          sx={{
            flex: 1,
            minWidth: '240px',
            maxWidth: '320px',
          }}
        >
          {!isFetchingNurseryOptions && nurseryOptions.length === 0 ? (
            <>
              <Typography
                color={theme.palette.TwClrTxtSecondary}
                sx={{
                  fontSize: '14px',
                  textAlign: 'left',
                }}
              >
                {strings.FROM_NURSERY_REQUIRED}
              </Typography>
              <Typography
                color={theme.palette.TwClrTxt}
                sx={{
                  fontSize: '16px',
                  fontWeight: 500,
                  textAlign: 'left',
                }}
              >
                {strings.NO_NURSERIES_WITH_REQUESTED_SPECIES}
              </Typography>
            </>
          ) : (
            <Dropdown
              id='nursery'
              label={strings.FROM_NURSERY_REQUIRED}
              placeholder={strings.SELECT_NURSERY}
              options={nurseryOptions}
              selectedValue={facilityId}
              onChange={(value) => setFacilityId(value !== undefined && value !== '' ? Number(value) : undefined)}
              fullWidth
              sx={{ textAlign: 'left' }}
              fixedMenu
            />
          )}
        </Box>

        {facilityId !== undefined && (projectOptions?.length ?? 0) > 0 && (
          <Box
            sx={{
              flex: 1,
              minWidth: '240px',
              maxWidth: '320px',
              textAlign: 'left',
            }}
          >
            <ProjectsDropdown<{ projectId?: number }>
              availableProjects={projectOptions}
              label={strings.PROJECT}
              record={{ projectId }}
              setRecord={(setFn) => {
                const nextRecord = setFn({ projectId });
                setProjectId(nextRecord.projectId);
              }}
            />
          </Box>
        )}
      </Box>

      {facilityId !== undefined && (
        <Box
          sx={{
            marginTop: theme.spacing(2),
            border: `1px solid ${theme.palette.TwClrBrdrTertiary}`,
          }}
        >
          <Box
            sx={{
              padding: theme.spacing(1.5, 2),
              borderBottom: `1px solid ${theme.palette.TwClrBrdrTertiary}`,
              backgroundColor: theme.palette.TwClrBgSecondary,
            }}
          >
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: theme.spacing(0.5),
              }}
            >
              <Typography
                color={theme.palette.TwClrTxt}
                sx={{
                  fontSize: '16px',
                  fontWeight: 400,
                  textAlign: 'left',
                }}
              >
                {strings.NURSERY_SUMMARY}
              </Typography>
              <Tooltip title={strings.NURSERY_SUMMARY_TOOLTIP}>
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
          </Box>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: '2fr 1fr 1fr 1fr',
              gap: theme.spacing(1),
              padding: theme.spacing(1, 2),
              backgroundColor: theme.palette.TwClrBgSecondary,
            }}
          >
            <Typography
              color={theme.palette.TwClrTxt}
              sx={{
                fontSize: '14px',
                fontWeight: 600,
                textAlign: 'left',
              }}
            >
              {strings.SPECIES}
            </Typography>
            <Typography
              color={theme.palette.TwClrTxt}
              sx={{
                fontSize: '14px',
                fontWeight: 600,
                textAlign: 'right',
              }}
            >
              {strings.READY_TO_PLANT}
            </Typography>
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'flex-end',
                gap: theme.spacing(0.5),
              }}
            >
              <Typography
                color={theme.palette.TwClrTxt}
                sx={{
                  fontSize: '14px',
                  fontWeight: 600,
                  textAlign: 'right',
                }}
              >
                {strings.REMAINING_TO_WITHDRAW}
              </Typography>
              <Tooltip title={strings.REMAINING_TO_WITHDRAW_TOOLTIP}>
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
            <Typography
              color={theme.palette.TwClrTxt}
              sx={{
                fontSize: '14px',
                fontWeight: 600,
                textAlign: 'right',
              }}
            >
              {strings.COVERAGE}
            </Typography>
          </Box>
          {sortedRequestSpecies.map((s, index) => (
            <NurserySummaryRow
              key={s.speciesId}
              species={s}
              ready={readyBySpecies.get(s.speciesId) ?? 0}
              index={index}
            />
          ))}
        </Box>
      )}
    </Box>
  );
};

type Step2ContentProps = {
  substrata: PlantingDateRequestRow['substrata'];
  batchesBySpecies: Map<number, BatchForWithdraw[]>;
  withdrawByBatchSubstratum: Record<string, number>;
  totalByBatch: Map<number, number>;
  setWithdrawByBatchSubstratum: (updater: (prev: Record<string, number>) => Record<string, number>) => void;
  cellKey: (batchId: number, substratumId: number) => string;
};

const Step2Content = ({
  substrata,
  batchesBySpecies,
  withdrawByBatchSubstratum,
  totalByBatch,
  setWithdrawByBatchSubstratum,
  cellKey,
}: Step2ContentProps): JSX.Element => {
  const theme = useTheme();

  const withdrawableSubstrata = useMemo(
    () =>
      substrata
        .map((substratum) => ({
          ...substratum,
          species: substratum.species.filter(
            (species) => species.quantity > 0 && (batchesBySpecies.get(species.speciesId)?.length ?? 0) > 0
          ),
        }))
        .filter((substratum) => substratum.species.length > 0),
    [batchesBySpecies, substrata]
  );

  if (withdrawableSubstrata.length === 0) {
    return (
      <Box
        sx={{
          padding: theme.spacing(2),
        }}
      >
        <Typography
          color={theme.palette.TwClrTxtSecondary}
          sx={{
            fontSize: '14px',
          }}
        >
          {'-'}
        </Typography>
      </Box>
    );
  }

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        gap: theme.spacing(3),
      }}
    >
      {withdrawableSubstrata.map((substratum) => (
        <Box
          key={substratum.substratumId}
          sx={{
            display: 'flex',
            flexDirection: 'column',
            gap: theme.spacing(2),
          }}
        >
          <Box
            sx={{
              display: 'flex',
              gap: theme.spacing(6),
            }}
          >
            <Box
              sx={{
                flexGrow: 1,
              }}
            >
              <Typography
                color={theme.palette.TwClrTxtSecondary}
                sx={{
                  fontSize: '14px',
                  textAlign: 'left',
                }}
              >
                {`${strings.STRATUM} *`}
              </Typography>
              <Typography
                sx={{
                  fontSize: '16px',
                  fontWeight: 500,
                  textAlign: 'left',
                }}
              >
                {substratum.stratumName}
              </Typography>
            </Box>
            <Box
              sx={{
                flexGrow: 1,
              }}
            >
              <Typography
                color={theme.palette.TwClrTxtSecondary}
                sx={{
                  fontSize: '14px',
                  textAlign: 'left',
                }}
              >
                {`${strings.SUBSTRATUM} *`}
              </Typography>
              <Typography
                sx={{
                  fontSize: '16px',
                  fontWeight: 500,
                  textAlign: 'left',
                }}
              >
                {substratum.substratumName}
              </Typography>
            </Box>
          </Box>
          {substratum.species.map((s) => (
            <RequestSpeciesBox
              key={s.speciesId}
              species={s}
              substratumId={substratum.substratumId}
              batches={batchesBySpecies.get(s.speciesId) ?? []}
              withdrawByBatchSubstratum={withdrawByBatchSubstratum}
              totalByBatch={totalByBatch}
              setWithdrawByBatchSubstratum={setWithdrawByBatchSubstratum}
              cellKey={cellKey}
            />
          ))}
        </Box>
      ))}
    </Box>
  );
};

export default WithdrawFromBatchesModal;
