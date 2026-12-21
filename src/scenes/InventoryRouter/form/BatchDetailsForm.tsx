import { type JSX, useCallback, useEffect, useMemo, useState } from 'react';

import { Box, Divider, Grid, Typography, useTheme } from '@mui/material';
import { Textfield } from '@terraware/web-components';
import { useDeviceInfo } from '@terraware/web-components/utils';
import getDateDisplayValue, { getTodaysDateFormatted } from '@terraware/web-components/utils/date';

import ProjectsDropdown from 'src/components/ProjectsDropdown';
import DatePicker from 'src/components/common/DatePicker';
import { SavableBatch } from 'src/hooks/batches/useSaveBatch';
import { useProjects } from 'src/hooks/useProjects';
import { useLocalization, useOrganization } from 'src/providers/hooks';
import { OriginPage } from 'src/scenes/InventoryRouter/InventoryBatchView';
import AccessionsDropdown from 'src/scenes/InventoryRouter/form/AccessionsDropdown';
import NurseryDropdownV2 from 'src/scenes/InventoryRouter/form/NurseryDropdownV2';
import SpeciesDropdown from 'src/scenes/InventoryRouter/form/SpeciesDropdown';
import SubLocationsDropdown from 'src/scenes/InventoryRouter/form/SubLocationsDropdown';
import { useAccessions } from 'src/scenes/InventoryRouter/form/useAccessions';
import { useNurseries } from 'src/scenes/InventoryRouter/form/useNurseries';
import { useSpeciesForm } from 'src/scenes/InventoryRouter/form/useSpeciesForm';
import { useSubLocations } from 'src/scenes/InventoryRouter/form/useSubLocations';
import { stateName } from 'src/types/Accession';
import { CreateBatchRequestPayload } from 'src/types/Batch';
import { getNurseryById } from 'src/utils/organization';
import useForm from 'src/utils/useForm';
import { useNumberFormatter } from 'src/utils/useNumberFormatter';
import useSnackbar from 'src/utils/useSnackbar';
import { useLocationTimeZone } from 'src/utils/useTimeZoneUtils';

export interface BatchDetailsFormProps {
  doValidateBatch: boolean;
  onBatchValidated: (batchDetails: { batch: SavableBatch; organizationId: number; timezone: string } | false) => void;
  origin: OriginPage;
  originId?: number;
}

type FormRecord = Partial<SavableBatch> | undefined;
type SavableFormRecord = Partial<SavableBatch>;

const QUANTITY_FIELDS = [
  'germinatingQuantity',
  'activeGrowthQuantity',
  'hardeningOffQuantity',
  'readyQuantity',
] as const;

type QuantityField = (typeof QUANTITY_FIELDS)[number];

const MANDATORY_FIELDS = ['addedDate', 'facilityId', ...QUANTITY_FIELDS, 'speciesId'] as const;

const DEFAULT_DATE = getTodaysDateFormatted();

type MandatoryField = (typeof MANDATORY_FIELDS)[number];

export default function BatchDetailsForm({
  doValidateBatch,
  onBatchValidated,
  originId,
  origin,
}: BatchDetailsFormProps): JSX.Element {
  const { strings } = useLocalization();
  const numberFormatter = useNumberFormatter();
  const { selectedOrganization } = useOrganization();
  const theme = useTheme();
  const snackBar = useSnackbar();
  const { isMobile } = useDeviceInfo();
  const locationTimezone = useLocationTimeZone();
  const [record, setRecord, onChange, onChangeCallback] = useForm<FormRecord>(undefined);

  const facilityId = origin === 'Nursery' ? originId : record?.facilityId;
  const speciesId = origin === 'Species' ? originId : record?.speciesId;

  const { availableSubLocations } = useSubLocations(facilityId, record);
  const { selectedSpecies } = useSpeciesForm(record);
  const { availableAccessions, selectedAccession } = useAccessions(record, selectedSpecies?.id ?? speciesId, true);
  const { availableNurseries } = useNurseries(record);
  const { availableProjects } = useProjects(record);

  const totalQuantity = useMemo(() => {
    if (record) {
      const activeGrowthQuantity = record?.activeGrowthQuantity ?? 0;
      const hardeningOffQuantity = record?.hardeningOffQuantity ?? 0;
      const readyQuantity = record?.readyQuantity ?? 0;
      return +activeGrowthQuantity + +hardeningOffQuantity + +readyQuantity;
    }
    return 0;
  }, [record]);
  const [validateFields, setValidateFields] = useState<boolean>(false);
  const timeZone = useMemo(() => {
    if (!facilityId || !selectedOrganization) {
      return '';
    }

    const facility = getNurseryById(selectedOrganization, Number(facilityId));

    const tz = locationTimezone.get(facility);
    return tz.id;
  }, [facilityId, locationTimezone, selectedOrganization]);

  const accessionQuantity = useMemo<{ value: number; display?: string } | undefined>(() => {
    if (!selectedAccession || selectedAccession.remainingQuantity === undefined) {
      return undefined;
    }

    if (selectedAccession.remainingUnits === 'Seeds') {
      return {
        value: Number(selectedAccession['remainingQuantity(raw)']),
        display: selectedAccession.remainingQuantity,
      };
    }

    return {
      value: Number(selectedAccession['estimatedCount(raw)']),
      display: selectedAccession.estimatedCount,
    };
  }, [selectedAccession]);

  const invalidFields = useMemo<Record<'germinating' | 'activeGrowth' | 'hardeningOff' | 'ready', string>>(() => {
    const invalid = { germinating: '', activeGrowth: '', hardeningOff: '', ready: '' };
    const germinatingQuantity = Number(record?.germinatingQuantity ?? 0);
    const activeGrowthQuantity = Number(record?.activeGrowthQuantity ?? 0);
    const hardeningOffQuantity = Number(record?.hardeningOffQuantity ?? 0);
    const readyQuantity = Number(record?.readyQuantity ?? 0);

    if (germinatingQuantity < 0) {
      invalid.germinating = strings.QUANTITY_MUST_BE_GREATER_THAN_OR_EQUAL_TO_ZERO;
    }
    if (activeGrowthQuantity < 0) {
      invalid.activeGrowth = strings.QUANTITY_MUST_BE_GREATER_THAN_OR_EQUAL_TO_ZERO;
    }
    if (hardeningOffQuantity < 0) {
      invalid.hardeningOff = strings.QUANTITY_MUST_BE_GREATER_THAN_OR_EQUAL_TO_ZERO;
    }
    if (readyQuantity < 0) {
      invalid.ready = strings.QUANTITY_MUST_BE_GREATER_THAN_OR_EQUAL_TO_ZERO;
    }

    if (selectedAccession) {
      const remainingSeeds = accessionQuantity?.value ?? 0;

      if (germinatingQuantity + totalQuantity > remainingSeeds) {
        if (germinatingQuantity && germinatingQuantity > remainingSeeds) {
          invalid.germinating = strings.NOT_ENOUGH_SEEDS_IN_ACCESSION;
        }
        if (activeGrowthQuantity && germinatingQuantity + activeGrowthQuantity > remainingSeeds) {
          invalid.activeGrowth = strings.NOT_ENOUGH_SEEDS_IN_ACCESSION;
        }
        if (
          hardeningOffQuantity &&
          germinatingQuantity + activeGrowthQuantity + hardeningOffQuantity > remainingSeeds
        ) {
          invalid.hardeningOff = strings.NOT_ENOUGH_SEEDS_IN_ACCESSION;
        }
        if (
          readyQuantity &&
          germinatingQuantity + activeGrowthQuantity + hardeningOffQuantity + readyQuantity > remainingSeeds
        ) {
          invalid.ready = strings.NOT_ENOUGH_SEEDS_IN_ACCESSION;
        }
      }
    }

    return invalid;
  }, [
    accessionQuantity,
    record?.germinatingQuantity,
    record?.hardeningOffQuantity,
    record?.activeGrowthQuantity,
    record?.readyQuantity,
    selectedAccession,
    strings,
    totalQuantity,
  ]);

  const hasErrors = useCallback(() => {
    if (record) {
      if (Object.values(invalidFields).some((val: string) => val !== '')) {
        return true;
      }

      const seedCount = QUANTITY_FIELDS.reduce(
        (acc: number, field: QuantityField): number => acc + (record[field] ? Number(record[field]) : 0),
        0
      );

      if (seedCount === 0) {
        snackBar.toastError(strings.ERROR_BATCH_SEED_COUNT);
        return true;
      }

      return MANDATORY_FIELDS.some((field: MandatoryField) => record[field] === '' || record[field] === undefined);
    }

    return true;
  }, [invalidFields, record, snackBar, strings]);

  const handleBatchValidation = useCallback(
    (savableRecord: SavableFormRecord) => {
      if (selectedOrganization) {
        if (hasErrors()) {
          setValidateFields(true);
          onBatchValidated(false);
          return;
        }

        onBatchValidated({
          batch: savableRecord as SavableBatch,
          organizationId: selectedOrganization?.id || -1,
          timezone: timeZone,
        });
      }
    },
    [hasErrors, onBatchValidated, selectedOrganization, timeZone]
  );

  useEffect(() => {
    setRecord((previousRecord: FormRecord): FormRecord => {
      if (!previousRecord) {
        return previousRecord;
      }

      const addedDateChanged = previousRecord.addedDate !== DEFAULT_DATE;
      return {
        ...previousRecord,
        addedDate: addedDateChanged ? previousRecord.addedDate : getTodaysDateFormatted(timeZone),
      };
    });
  }, [timeZone, setRecord]);

  useEffect(() => {
    if (record) {
      return;
    }

    const newBatch: Partial<CreateBatchRequestPayload> = {
      addedDate: DEFAULT_DATE,
      germinatingQuantity: 0,
      hardeningOffQuantity: 0,
      activeGrowthQuantity: 0,
      readyQuantity: 0,
      facilityId,
      speciesId,
    };

    const initBatch = () => ({
      ...newBatch,
      id: -1,
      batchNumber: '',
      latestObservedTime: '',
      version: 0,
    });

    setRecord(initBatch());
  }, [setRecord, selectedOrganization, facilityId, speciesId, record]);

  useEffect(() => {
    if (record && doValidateBatch) {
      handleBatchValidation(record);
    }
  }, [record, doValidateBatch, handleBatchValidation]);

  const gridSize = useMemo(() => (isMobile ? 12 : 6), [isMobile]);

  const paddingSeparator = useMemo(() => (isMobile ? 0 : 1.5), [isMobile]);

  const changeDate = useCallback(
    (id: string, value?: Date | null) => {
      const date = value ? getDateDisplayValue(value.getTime(), timeZone) : null;
      onChange(id, date);
    },
    [timeZone, onChange]
  );

  const getOnChangeDate = useCallback(
    (id: string) => {
      return (value?: Date | null) => {
        changeDate(id, value);
      };
    },
    [changeDate]
  );

  const marginTop = {
    marginTop: theme.spacing(0.5),
  };

  const dropdownPadding = theme.spacing(0.5, 0, 1, 2);

  const isUndefinedQuantity = (val?: string | number) => val === undefined || val === '';

  // when sublocations change, clear current sublocations in the record
  useEffect(() => {
    // if this is a read-only view of an existing batch, don't update the sublocations
    if (record?.id !== -1) {
      return;
    }
    setRecord((previousRecord: FormRecord): FormRecord => {
      if (!previousRecord) {
        return previousRecord;
      }

      return {
        ...previousRecord,
        subLocationIds: [],
      };
    });
  }, [availableSubLocations, record?.id, setRecord]);

  return (
    <>
      {record && (
        <>
          <Grid
            container
            spacing={1}
            size={12}
            sx={{
              textAlign: 'left',
            }}
          >
            {['InventoryAdd', 'Nursery'].includes(origin) && (
              <Grid
                size={12}
                sx={{
                  padding: dropdownPadding,
                }}
              >
                <SpeciesDropdown<FormRecord> record={record} setRecord={setRecord} validateFields={validateFields} />
              </Grid>
            )}

            <Grid
              size={12}
              sx={{
                padding: dropdownPadding,
              }}
            >
              <AccessionsDropdown<FormRecord>
                availableAccessions={availableAccessions}
                record={record}
                setRecord={setRecord}
              />
              {selectedAccession && (
                <Box
                  sx={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    flexDirection: isMobile ? 'column' : 'row',
                  }}
                >
                  <Typography
                    sx={{
                      fontSize: '14px',
                      fontWeight: 400,
                      marginTop: 1,
                    }}
                  >
                    {strings.STATE}: {stateName(selectedAccession.state)}
                  </Typography>
                  {accessionQuantity === undefined && (
                    <Typography
                      sx={{
                        fontSize: '14px',
                        fontWeight: 400,
                        marginTop: 1,
                      }}
                    >
                      {strings.NO_QUANTITY_SET}
                    </Typography>
                  )}
                  {accessionQuantity !== undefined && (
                    <Typography
                      sx={{
                        fontSize: '14px',
                        fontWeight: 400,
                        marginTop: 1,
                      }}
                    >
                      {strings.REMAINING_SEEDS}: {accessionQuantity.display}
                    </Typography>
                  )}
                </Box>
              )}
            </Grid>

            {['InventoryAdd', 'Species'].includes(origin) && (
              <Grid
                size={12}
                sx={{
                  padding: dropdownPadding,
                }}
              >
                <NurseryDropdownV2
                  availableNurseries={availableNurseries}
                  record={record}
                  setRecord={setRecord}
                  validateFields={validateFields}
                />
              </Grid>
            )}

            {availableSubLocations && availableSubLocations.length > 0 && (
              <Grid
                size={12}
                sx={{
                  padding: dropdownPadding,
                }}
              >
                <SubLocationsDropdown<FormRecord>
                  availableSubLocations={availableSubLocations}
                  record={record}
                  setRecord={setRecord}
                />
              </Grid>
            )}

            {availableProjects && availableProjects.length > 0 && (
              <Grid
                size={12}
                sx={{
                  padding: dropdownPadding,
                }}
              >
                <ProjectsDropdown<FormRecord>
                  availableProjects={availableProjects}
                  record={record}
                  setRecord={setRecord}
                />
              </Grid>
            )}

            <Grid
              size={gridSize}
              sx={{
                paddingLeft: paddingSeparator,
              }}
            >
              <DatePicker
                id='addedDate'
                label={strings.DATE_ADDED_REQUIRED}
                aria-label={strings.DATE_ADDED}
                value={record.addedDate}
                maxDate={getTodaysDateFormatted(timeZone)}
                onChange={getOnChangeDate('addedDate')}
                defaultTimeZone={timeZone}
              />
            </Grid>

            <Grid sx={marginTop} size={12}>
              <Divider />
            </Grid>

            <Grid
              size={gridSize}
              sx={{
                paddingLeft: paddingSeparator,
                ...marginTop,
                marginRight: isMobile ? 0 : theme.spacing(2),
              }}
            >
              <DatePicker
                id='seedsSownDate'
                label={strings.SEEDS_SOWN_DATE}
                aria-label={strings.SEEDS_SOWN_DATE}
                value={record.seedsSownDate}
                onChange={getOnChangeDate('seedsSownDate')}
                defaultTimeZone={timeZone}
              />
            </Grid>

            <Grid
              size={gridSize}
              sx={[
                {
                  paddingRight: paddingSeparator,
                },
                ...(Array.isArray(marginTop) ? marginTop : [marginTop]),
              ]}
            >
              <Textfield
                id='germinatingQuantity'
                value={record.germinatingQuantity}
                onChange={onChangeCallback('germinatingQuantity')}
                type='number'
                label={strings.GERMINATION_ESTABLISHMENT_QUANTITY_REQUIRED}
                tooltipTitle={strings.TOOLTIP_GERMINATION_ESTABLISHMENT_QUANTITY}
                errorText={
                  validateFields
                    ? isUndefinedQuantity(record.germinatingQuantity)
                      ? strings.REQUIRED_FIELD
                      : invalidFields.germinating
                    : ''
                }
                min={0}
                disabledCharacters={['.']}
              />
            </Grid>

            <Grid
              size={gridSize}
              sx={[
                {
                  paddingLeft: paddingSeparator,
                },
                ...(Array.isArray(marginTop) ? marginTop : [marginTop]),
              ]}
            >
              <DatePicker
                id='germinationStartedDate'
                label={strings.GERMINATION_ESTABLISHMENT_STARTED_DATE}
                aria-label={strings.GERMINATION_ESTABLISHMENT_STARTED_DATE}
                value={record.germinationStartedDate}
                onChange={getOnChangeDate('germinationStartedDate')}
                defaultTimeZone={timeZone}
              />
            </Grid>

            <Grid
              size={gridSize}
              sx={[
                {
                  paddingRight: paddingSeparator,
                },
                ...(Array.isArray(marginTop) ? marginTop : [marginTop]),
              ]}
            >
              <Textfield
                id='activeGrowthQuantity'
                value={record.activeGrowthQuantity}
                onChange={onChangeCallback('activeGrowthQuantity')}
                type='number'
                label={strings.ACTIVE_GROWTH_QUANTITY_REQUIRED}
                tooltipTitle={strings.TOOLTIP_ACTIVE_GROWTH_QUANTITY}
                errorText={
                  validateFields
                    ? isUndefinedQuantity(record.activeGrowthQuantity)
                      ? strings.REQUIRED_FIELD
                      : invalidFields.activeGrowth
                    : ''
                }
                min={0}
                disabledCharacters={['.']}
              />
            </Grid>

            <Grid
              size={gridSize}
              sx={[
                {
                  paddingLeft: paddingSeparator,
                },
                ...(Array.isArray(marginTop) ? marginTop : [marginTop]),
              ]}
            >
              <DatePicker
                id='readyByDate'
                label={strings.ESTIMATED_READY_DATE}
                aria-label={strings.ESTIMATED_READY_DATE}
                value={record.readyByDate}
                onChange={getOnChangeDate('readyByDate')}
                defaultTimeZone={timeZone}
              />
            </Grid>

            <Grid
              size={gridSize}
              sx={[
                {
                  paddingRight: paddingSeparator,
                },
                ...(Array.isArray(marginTop) ? marginTop : [marginTop]),
              ]}
            >
              <Textfield
                errorText={
                  validateFields
                    ? isUndefinedQuantity(record.hardeningOffQuantity)
                      ? strings.REQUIRED_FIELD
                      : invalidFields.hardeningOff
                    : ''
                }
                disabledCharacters={['.']}
                id='hardeningOffQuantity'
                label={strings.HARDENING_OFF_QUANTITY_REQUIRED}
                min={0}
                onChange={onChangeCallback('hardeningOffQuantity')}
                tooltipTitle={strings.TOOLTIP_HARDENING_OFF_QUANTITY}
                type='number'
                value={record.hardeningOffQuantity}
              />
            </Grid>

            <Grid
              size={gridSize}
              sx={[
                {
                  paddingLeft: paddingSeparator,
                },
                ...(Array.isArray(marginTop) ? marginTop : [marginTop]),
              ]}
            />

            <Grid
              size={gridSize}
              sx={[
                {
                  paddingRight: paddingSeparator,
                },
                ...(Array.isArray(marginTop) ? marginTop : [marginTop]),
              ]}
            >
              <Textfield
                id='readyQuantity'
                value={record.readyQuantity}
                onChange={onChangeCallback('readyQuantity')}
                type='number'
                label={strings.READY_TO_PLANT_QUANTITY_REQUIRED}
                tooltipTitle={strings.TOOLTIP_READY_TO_PLANT_QUANTITY}
                errorText={
                  validateFields
                    ? isUndefinedQuantity(record.readyQuantity)
                      ? strings.REQUIRED_FIELD
                      : invalidFields.ready
                    : ''
                }
                min={0}
                disabledCharacters={['.']}
              />
            </Grid>

            <Grid
              size={gridSize}
              sx={[
                {
                  paddingLeft: paddingSeparator,
                },
                ...(Array.isArray(marginTop) ? marginTop : [marginTop]),
              ]}
            />

            <Grid
              size={gridSize}
              sx={[
                {
                  paddingRight: paddingSeparator,
                },
                ...(Array.isArray(marginTop) ? marginTop : [marginTop]),
              ]}
            >
              <Textfield
                id='totalQuantity'
                value={numberFormatter.format(totalQuantity)}
                type='text'
                label={strings.TOTAL_QUANTITY}
                display={true}
                tooltipTitle={strings.TOOLTIP_TOTAL_QUANTITY}
              />
            </Grid>

            <Grid sx={marginTop} size={12}>
              <Divider />
            </Grid>

            <Grid
              size={12}
              sx={{
                padding: theme.spacing(3, 0, 1, 2),
              }}
            >
              <Textfield
                id='notes'
                value={record?.notes}
                onChange={onChangeCallback('notes')}
                type='textarea'
                label={strings.NOTES}
              />
            </Grid>
          </Grid>
        </>
      )}
    </>
  );
}
