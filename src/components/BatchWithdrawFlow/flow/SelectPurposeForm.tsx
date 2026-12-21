import React, { type JSX, useCallback, useEffect, useMemo, useState } from 'react';

import {
  Container,
  FormControl,
  FormControlLabel,
  FormLabel,
  Grid,
  Radio,
  RadioGroup,
  Typography,
  useTheme,
} from '@mui/material';
import { Dropdown, DropdownItem, IconTooltip, Textfield } from '@terraware/web-components';
import getDateDisplayValue, { getTodaysDateFormatted, isInTheFuture } from '@terraware/web-components/utils/date';

import ProjectsDropdown from 'src/components/ProjectsDropdown';
import SubstratumSelector, { StratumInfo, SubstratumInfo } from 'src/components/SubstratumSelector';
import WithdrawalCustomPurposeSelector from 'src/components/WithdrawalCustomPurposeSelector';
import DatePicker from 'src/components/common/DatePicker';
import Divisor from 'src/components/common/Divisor';
import PageForm from 'src/components/common/PageForm';
import { APP_PATHS } from 'src/constants';
import useOrganizationPlantingSites from 'src/hooks/useOrganizationPlantingSites';
import { useOrganizationSpecies } from 'src/hooks/useOrganizationSpecies';
import { useProjects } from 'src/hooks/useProjects';
import { useOrganization } from 'src/providers/hooks';
import strings from 'src/strings';
import { BatchWithdrawalPayload, NurseryWithdrawalPurposes, NurseryWithdrawalRequest } from 'src/types/Batch';
import { Facility } from 'src/types/Facility';
import { Project } from 'src/types/Project';
import { SearchResponseElement } from 'src/types/Search';
import { getAllNurseries, getNurseryById, isContributor } from 'src/utils/organization';
import useDeviceInfo from 'src/utils/useDeviceInfo';
import { useNumberFormatter } from 'src/utils/useNumberFormatter';
import useSnackbar from 'src/utils/useSnackbar';
import { useLocationTimeZone } from 'src/utils/useTimeZoneUtils';
import { isCustomPurposeTooLong } from 'src/utils/withdrawalCustomPurposes';

type SelectPurposeFormProps = {
  onNext: (withdrawal: NurseryWithdrawalRequest) => void;
  batches: SearchResponseElement[];
  nurseryWithdrawal: NurseryWithdrawalRequest;
  onCancel: () => void;
  saveText: string;
  setFilterProjectId: (projectId: number) => void;
};

const { OUTPLANT, NURSERY_TRANSFER, DEAD, OTHER } = NurseryWithdrawalPurposes;

export default function SelectPurposeForm(props: SelectPurposeFormProps): JSX.Element {
  const { nurseryWithdrawal, onNext, batches, onCancel, saveText, setFilterProjectId } = props;

  const { selectedOrganization } = useOrganization();
  const numberFormatter = useNumberFormatter();
  const contributor = isContributor(selectedOrganization);
  const snackbar = useSnackbar();
  const { isMobile } = useDeviceInfo();
  const theme = useTheme();

  const { plantingSites, isLoading } = useOrganizationPlantingSites({ full: true });

  const { species } = useOrganizationSpecies();
  const { availableProjects: projects } = useProjects();

  const [isNurseryTransfer, setIsNurseryTransfer] = useState(contributor ? true : false);
  const [isOutplant, setIsOutplant] = useState(nurseryWithdrawal.purpose === OUTPLANT);
  const [fieldsErrors, setFieldsErrors] = useState<{ [key: string]: string | undefined }>({});
  const [isCustomPurposeBusy, setIsCustomPurposeBusy] = useState(false);
  const [localRecord, setLocalRecord] = useState<NurseryWithdrawalRequest>(nurseryWithdrawal);
  const [selectedNursery, setSelectedNursery] = useState<Facility>();
  const [destinationNurseriesOptions, setDestinationNurseriesOptions] = useState<DropdownItem[]>();
  const [isSingleBatch] = useState<boolean>(batches.length === 1);
  const [withdrawnQuantity, setWithdrawnQuantity] = useState<number>(0);
  const [readyQuantityWithdrawn, setReadyQuantityWithdrawn] = useState<number>(0);
  const [activeGrowthQuantityWithdrawn, setActiveGrowthQuantityWithdrawn] = useState<number>(0);
  const [hardeningOffQuantityWithdrawn, setHardeningOffQuantityWithdrawn] = useState<number>(0);
  const [germinatingQuantityWithdrawn, setGerminatingQuantityWithdrawn] = useState<number>(0);
  const [strata, setStrata] = useState<any[]>([]);
  const [stratumId, setStratumId] = useState<number>();
  const [noReadySeedlings, setNoReadySeedlings] = useState<boolean>(false);
  const [selectedStratum, setSelectedStratum] = useState<StratumInfo>();
  const [selectedSubstratum, setSelectedSubstratum] = useState<SubstratumInfo>();
  const [projectRecord, setProjectRecord] = useState<{ projectId?: number }>({});

  const speciesMap = useMemo((): Record<string, string> => {
    return species.reduce((acc, sp) => {
      const { scientificName, commonName } = sp;
      return {
        ...acc,
        [sp.id]: commonName ? `${scientificName} (${commonName})` : scientificName,
      };
    }, {});
  }, [species]);

  const tz = useLocationTimeZone().get(selectedNursery);
  const timeZone = tz.id;

  const availableProjects = useMemo(
    () =>
      projects?.filter((project: Project) =>
        batches.some(
          (batch: SearchResponseElement) =>
            // Only show projects that are represented within the available batches
            Number(batch.project_id) === project.id &&
            // And apply to the selected facility
            (selectedNursery ? Number(batch.facility_id) === selectedNursery.id : true) &&
            (isOutplant ? batch['readyQuantity(raw)'] && Number(batch['readyQuantity(raw)']) > 0 : true)
        )
      ),
    [projects, batches, selectedNursery, isOutplant]
  );

  useEffect(() => {
    setLocalRecord((previousRecord: NurseryWithdrawalRequest): NurseryWithdrawalRequest => {
      return {
        ...previousRecord,
        withdrawnDate: getTodaysDateFormatted(timeZone),
      };
    });
  }, [timeZone, setLocalRecord]);

  const updateField = (field: keyof NurseryWithdrawalRequest, value: any) => {
    setLocalRecord((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const updatePurpose = useCallback((value: string) => {
    updateField('purpose', value);
    if (value !== OTHER) {
      updateField('customPurpose', undefined);
    }
    if (value === NURSERY_TRANSFER) {
      setIsNurseryTransfer(true);
    } else {
      setIsNurseryTransfer(false);
    }
    const outplant = value === OUTPLANT;
    setIsOutplant(outplant);
  }, []);

  const onChangePurpose = (event: React.ChangeEvent<HTMLInputElement>) => {
    const value = (event.target as HTMLInputElement).value;
    updatePurpose(value);
  };

  const onChangeStratum = (value?: StratumInfo) => {
    const onlySubstratum = value?.substrata?.length === 1 ? value.substrata[0] : undefined;
    setSelectedStratum(value);
    setSelectedSubstratum(onlySubstratum);
    setStratumId(value ? Number(value.id) : undefined);
    updateField('substratumId', onlySubstratum?.id);
  };

  const onChangePlantingSite = (value: string) => {
    updateField('plantingSiteId', value);
    const plantingSite = plantingSites ? plantingSites.find((site) => site.id.toString() === value.toString()) : null;
    const siteStrata = plantingSite?.strata || [];
    setStrata(siteStrata);
    const selectableStrata = siteStrata.filter((stratum) => stratum.substrata);
    onChangeStratum(selectableStrata.length === 1 ? selectableStrata[0] : undefined);
  };

  const onChangeSubstratum = (value: any) => {
    setSelectedSubstratum(value);
    updateField('substratumId', value?.id);
  };

  const setIndividualError = (id: string, error?: string) => {
    setFieldsErrors((prev) => ({
      ...prev,
      [id]: error,
    }));
  };

  const validateDate = (id: string, value?: any, allowFutureDates?: boolean) => {
    if (!value) {
      setIndividualError(id, strings.REQUIRED_FIELD);
      return false;
    } else if (isNaN(value.getTime())) {
      setIndividualError(id, strings.INVALID_DATE);
      return false;
    } else if (!allowFutureDates && isInTheFuture(value.getTime())) {
      setIndividualError(id, strings.NO_FUTURE_DATES);
      return false;
    } else {
      setIndividualError(id, '');
      return true;
    }
  };

  const onChangeDate = (id: 'readyByDate' | 'withdrawnDate', value?: any, allowFutureDates?: boolean) => {
    const date = value ? getDateDisplayValue(value.getTime(), timeZone) : null;
    const valid = validateDate(id, value, allowFutureDates);
    if (valid) {
      updateField(id, date);
    }
  };

  const validateNurseryTransfer = () => {
    if (isNurseryTransfer) {
      if (!localRecord.destinationFacilityId) {
        setIndividualError('destinationFacilityId', strings.REQUIRED_FIELD);
        return false;
      } else {
        setIndividualError('destinationFacilityId', '');
      }
    }
    return true;
  };

  const validateSelectedNursery = () => {
    if (!selectedNursery) {
      setIndividualError('fromFacilityId', strings.REQUIRED_FIELD);
      return false;
    } else {
      setIndividualError('fromFacilityId', '');
      return true;
    }
  };

  const validateWithdrawnQuantity = () => {
    if (isSingleBatch && isOutplant) {
      if (withdrawnQuantity) {
        if (isNaN(withdrawnQuantity)) {
          setIndividualError('withdrawnQuantity', strings.INVALID_VALUE);
          return false;
        } else {
          if (withdrawnQuantity > Number(batches[0]['readyQuantity(raw)'])) {
            setIndividualError('withdrawnQuantity', strings.WITHDRAWN_QUANTITY_ERROR);
            return false;
          }
        }
      } else {
        setIndividualError('withdrawnQuantity', strings.REQUIRED_FIELD);
        return false;
      }
    }
    setIndividualError('withdrawnQuantity', '');
    return true;
  };

  const validateQuantities = () => {
    let allValid = true;
    if (isSingleBatch && !isOutplant) {
      if (
        activeGrowthQuantityWithdrawn === 0 &&
        hardeningOffQuantityWithdrawn === 0 &&
        readyQuantityWithdrawn === 0 &&
        germinatingQuantityWithdrawn === 0
      ) {
        setIndividualError('totalQuantityWithdrawn', strings.WITHDRAWN_QUANTITY_GREATER_THAN_ZERO_ERROR);
        allValid = false;
      } else {
        setIndividualError('totalQuantityWithdrawn', '');
      }

      if (!activeGrowthQuantityWithdrawn && activeGrowthQuantityWithdrawn !== 0) {
        setIndividualError('activeGrowthQuantityWithdrawn', strings.REQUIRED_FIELD);
        allValid = false;
      } else {
        if (isNaN(activeGrowthQuantityWithdrawn)) {
          setIndividualError('activeGrowthQuantityWithdrawn', strings.INVALID_VALUE);
          allValid = false;
        } else {
          if (Number(activeGrowthQuantityWithdrawn) > Number(batches[0]['activeGrowthQuantity(raw)'])) {
            setIndividualError('activeGrowthQuantityWithdrawn', strings.WITHDRAWN_QUANTITY_ERROR);
            allValid = false;
          } else {
            setIndividualError('activeGrowthQuantityWithdrawn', '');
          }
        }
      }

      if (!hardeningOffQuantityWithdrawn && hardeningOffQuantityWithdrawn !== 0) {
        setIndividualError('hardeningOffQuantityWithdrawn', strings.REQUIRED_FIELD);
        allValid = false;
      } else {
        if (isNaN(hardeningOffQuantityWithdrawn)) {
          setIndividualError('hardeningOffQuantityWithdrawn', strings.INVALID_VALUE);
          allValid = false;
        } else {
          if (Number(hardeningOffQuantityWithdrawn) > Number(batches[0]['hardeningOffQuantity(raw)'])) {
            setIndividualError('hardeningOffQuantityWithdrawn', strings.WITHDRAWN_QUANTITY_ERROR);
            allValid = false;
          } else {
            setIndividualError('hardeningOffQuantityWithdrawn', '');
          }
        }
      }

      if (!readyQuantityWithdrawn && readyQuantityWithdrawn !== 0) {
        setIndividualError('readyQuantityWithdrawn', strings.REQUIRED_FIELD);
        allValid = false;
      } else {
        if (isNaN(readyQuantityWithdrawn)) {
          setIndividualError('readyQuantityWithdrawn', strings.INVALID_VALUE);
          allValid = false;
        } else {
          if (Number(readyQuantityWithdrawn) > Number(batches[0]['readyQuantity(raw)'])) {
            setIndividualError('readyQuantityWithdrawn', strings.WITHDRAWN_QUANTITY_ERROR);
            allValid = false;
          } else {
            setIndividualError('readyQuantityWithdrawn', '');
          }
        }
      }

      if (!germinatingQuantityWithdrawn && germinatingQuantityWithdrawn !== 0) {
        setIndividualError('germinatingQuantityWithdrawn', strings.REQUIRED_FIELD);
        allValid = false;
      } else {
        if (isNaN(germinatingQuantityWithdrawn)) {
          setIndividualError('germinatingQuantityWithdrawn', strings.INVALID_VALUE);
          allValid = false;
        } else {
          if (Number(germinatingQuantityWithdrawn) > Number(batches[0]['germinatingQuantity(raw)'])) {
            setIndividualError('germinatingQuantityWithdrawn', strings.WITHDRAWN_QUANTITY_ERROR);
            allValid = false;
          } else {
            setIndividualError('germinatingQuantityWithdrawn', '');
          }
        }
      }
    }
    return allValid;
  };

  const validatePlantingSiteSubstratum = () => {
    setIndividualError('plantingSiteId', '');
    setIndividualError('stratumId', '');
    setIndividualError('substratumId', '');

    if (!isOutplant) {
      return true;
    }

    if (!localRecord.plantingSiteId) {
      setIndividualError('plantingSiteId', strings.REQUIRED_FIELD);
    }

    if (!strata.length) {
      // stratum/substratum not required if site has no strata/substrata
      return !!localRecord.plantingSiteId;
    }

    if (!stratumId) {
      setIndividualError('stratumId', strings.REQUIRED_FIELD);
    }

    if (!localRecord.substratumId) {
      setIndividualError('substratumId', strings.REQUIRED_FIELD);
    }

    return localRecord.plantingSiteId && localRecord.substratumId;
  };

  const onNextHandler = () => {
    const customPurposeInvalid =
      localRecord.purpose === OTHER && isCustomPurposeTooLong(localRecord.customPurpose ?? '');
    const nurseryTransferInvalid = !validateNurseryTransfer();
    const selectedNurseryInvalid = !validateSelectedNursery();
    const withdrawnQuantityInvalid = !validateWithdrawnQuantity();
    const plantingSiteSubstratumInvalid = !validatePlantingSiteSubstratum();
    const germinatingReadyAndActiveGrowthInvalid = !validateQuantities();
    if (
      fieldsErrors.withdrawnDate ||
      customPurposeInvalid ||
      nurseryTransferInvalid ||
      selectedNurseryInvalid ||
      withdrawnQuantityInvalid ||
      plantingSiteSubstratumInvalid ||
      germinatingReadyAndActiveGrowthInvalid
    ) {
      return;
    }

    const isSingleOutplant = isSingleBatch && isOutplant;

    onNext({
      ...localRecord,
      destinationFacilityId: isNurseryTransfer ? localRecord.destinationFacilityId : undefined,
      plantingSiteId: isOutplant ? localRecord.plantingSiteId : undefined,
      substratumId: isOutplant ? localRecord.substratumId : undefined,
      facilityId: Number(selectedNursery?.id || -1),
      batchWithdrawals: batches
        .filter((batch: SearchResponseElement) => {
          return (
            `${batch.facility_id as string}` === selectedNursery?.id.toString() &&
            (!isOutplant || Number(batch['readyQuantity(raw)']) > 0)
          );
        })
        .map((batch: SearchResponseElement): BatchWithdrawalPayload => ({
          batchId: Number(batch.id),
          germinatingQuantityWithdrawn: isSingleOutplant ? 0 : isSingleBatch ? germinatingQuantityWithdrawn || 0 : 0,
          activeGrowthQuantityWithdrawn: isSingleOutplant ? 0 : isSingleBatch ? activeGrowthQuantityWithdrawn || 0 : 0,
          hardeningOffQuantityWithdrawn: isSingleOutplant ? 0 : isSingleBatch ? hardeningOffQuantityWithdrawn || 0 : 0,
          readyQuantityWithdrawn: isSingleOutplant
            ? withdrawnQuantity || 0
            : isSingleBatch
              ? readyQuantityWithdrawn || 0
              : 0,
        })),
    });
  };

  const onChangeFromNursery = (facilityIdSelected: string) => {
    if (selectedOrganization) {
      const foundNursery = getNurseryById(selectedOrganization, Number(facilityIdSelected));
      setSelectedNursery(foundNursery);
    }
  };

  const nurseriesOptions = useMemo(() => {
    if (!selectedOrganization) {
      return [];
    }

    const nurseries = batches
      .filter((batchData: SearchResponseElement) => {
        if (isOutplant) {
          return Number(batchData['readyQuantity(raw)']) > 0;
        }
        return Number(batchData['totalQuantity(raw)']) + Number(batchData['germinatingQuantity(raw)']) > 0;
      })
      .reduce((acc: Record<string, DropdownItem>, batch: SearchResponseElement) => {
        if (!acc[`${batch.facility_id as string}`]) {
          acc[`${batch.facility_id as string}`] = {
            label: `${batch.facility_name as string}`,
            value: batch.facility_id,
          };
        }
        return acc;
      }, {});

    return Object.values(nurseries).sort((a, b) =>
      `${a.label}`.toLowerCase().localeCompare(`${b.label}`.toLowerCase())
    );
  }, [batches, isOutplant, selectedOrganization]);

  useEffect(() => {
    if (nurseriesOptions.length === 1 && !selectedNursery && selectedOrganization) {
      setSelectedNursery(getNurseryById(selectedOrganization, Number(nurseriesOptions[0].value)));
    }
  }, [nurseriesOptions, selectedNursery, selectedOrganization]);

  const getPlantingSitesOptions = () => {
    return plantingSites.map((plantingSite) => ({
      label: plantingSite.name,
      value: plantingSite.id.toString(),
    }));
  };

  const gridSize = () => (isMobile ? 12 : 6);

  useEffect(() => {
    if (selectedOrganization) {
      const allNurseries = getAllNurseries(selectedOrganization);
      const destinationNurseries = allNurseries.filter(
        (nursery) => nursery.id.toString() !== selectedNursery?.id.toString()
      );
      setDestinationNurseriesOptions(
        destinationNurseries.map((nursery) => ({ label: nursery.name, value: nursery.id.toString() }))
      );
    }
  }, [selectedNursery, selectedOrganization, isOutplant]);

  useEffect(() => {
    setWithdrawnQuantity(
      (readyQuantityWithdrawn ? Number(readyQuantityWithdrawn) : 0) +
        (activeGrowthQuantityWithdrawn ? Number(activeGrowthQuantityWithdrawn) : 0) +
        (hardeningOffQuantityWithdrawn ? Number(hardeningOffQuantityWithdrawn) : 0) +
        (germinatingQuantityWithdrawn ? Number(germinatingQuantityWithdrawn) : 0)
    );
  }, [
    readyQuantityWithdrawn,
    activeGrowthQuantityWithdrawn,
    hardeningOffQuantityWithdrawn,
    germinatingQuantityWithdrawn,
  ]);

  useEffect(() => {
    if (localRecord.purpose === OUTPLANT) {
      const hasReadyQuantities = batches.some((batch) => {
        if (selectedNursery && `${batch.facility_id as string}` !== selectedNursery.id.toString()) {
          return false;
        }
        return Number(batch['readyQuantity(raw)']) > 0;
      });

      if (!hasReadyQuantities) {
        if (!noReadySeedlings) {
          setNoReadySeedlings(true);
          updatePurpose(NURSERY_TRANSFER);
        }
        return;
      }
    }
  }, [localRecord.purpose, noReadySeedlings, snackbar, selectedNursery, batches, updatePurpose]);

  const batchesFromNursery = useMemo(() => {
    return batches.filter(
      (batch) => !selectedNursery || `${batch.facility_id as string}` === selectedNursery.id.toString()
    );
  }, [batches, selectedNursery]);

  const batchSpeciesNames = useMemo(() => {
    const batchSpeciesIds = batchesFromNursery.map((batch) => `${batch.species_id as string}`);
    const speciesIds: string[] = Array.from(new Set(batchSpeciesIds));
    return speciesIds.map((speciesId: string) => speciesMap[speciesId] || strings.NAME_UNKNOWN);
  }, [batchesFromNursery, speciesMap]);

  const totalReadyQuantity = useMemo(() => {
    return batchesFromNursery.reduce((acc, batch) => acc + (Number(batch['readyQuantity(raw)']) || 0), 0);
  }, [batchesFromNursery]);

  const noPlantingSites = useMemo(() => !isLoading && !plantingSites.length, [isLoading, plantingSites]);

  const outplantDisabled = useMemo(() => noPlantingSites || noReadySeedlings, [noPlantingSites, noReadySeedlings]);

  const getOutplantLabel = () => {
    return (
      <>
        {strings.PLANTING}
        {noPlantingSites ? (
          <IconTooltip placement='top' title={strings.PLANTINGS_REQUIRE_PLANTING_SITES} />
        ) : (
          <IconTooltip placement='top' title={strings.PLANTINGS_REQUIRE_READY_TO_PLANT_SEEDLINGS} />
        )}
      </>
    );
  };

  const nurseryTransferDisabled = useMemo(() => {
    if (!destinationNurseriesOptions) {
      return false;
    }
    return destinationNurseriesOptions.length === 0;
  }, [destinationNurseriesOptions]);

  const getNurseryTransferLabel = () => {
    return (
      <>
        {strings.NURSERY_TRANSFER}
        {nurseryTransferDisabled && (
          <IconTooltip placement='top' title={strings.NURSERY_TRANSFERS_REQUIRE_DESTINATIONS} />
        )}
      </>
    );
  };

  useEffect(() => {
    if (localRecord.purpose === OUTPLANT && outplantDisabled) {
      updatePurpose(NURSERY_TRANSFER);
    } else if (localRecord.purpose === NURSERY_TRANSFER && nurseryTransferDisabled) {
      updatePurpose(DEAD);
    }
  }, [localRecord.purpose, outplantDisabled, nurseryTransferDisabled, updatePurpose]);

  return (
    <PageForm
      cancelID='cancelInventoryWithdraw'
      saveID='saveInventoryWithdraw'
      onCancel={onCancel}
      onSave={onNextHandler}
      saveButtonText={saveText}
      // A rename in flight hasn't reached the record yet; moving on would record the old name.
      saveDisabled={isCustomPurposeBusy}
    >
      <Container
        maxWidth={false}
        sx={{
          display: 'flex',
          margin: '0 auto',
          width: isMobile ? '100%' : '700px',
          paddingLeft: theme.spacing(isMobile ? 0 : 4),
          paddingRight: theme.spacing(isMobile ? 0 : 4),
          paddingTop: theme.spacing(5),
        }}
      >
        <Grid
          container
          sx={{
            width: isMobile ? '100%' : '700px',
            backgroundColor: theme.palette.TwClrBg,
            borderRadius: theme.spacing(4),
            padding: theme.spacing(3),
          }}
        >
          <Grid size={12}>
            <Typography variant='h2' sx={{ fontSize: '18px', fontWeight: 'bold', marginBottom: theme.spacing(2) }}>
              {strings.WITHDRAWAL_DETAILS}
            </Typography>
            <Typography>{strings.WITHDRAW_INSTRUCTIONS}</Typography>
            <Grid
              sx={{
                padding: theme.spacing(2, 0, 0),
              }}
            >
              <Textfield
                display
                preserveNewlines
                id='batchesSelected'
                type='textarea'
                value={batches.map((batch) => batch.batchNumber).join(', ')}
                truncateConfig={{
                  maxHeight: 80,
                  showMoreText: strings.SEE_MORE,
                  showLessText: strings.SEE_LESS,
                  alignment: 'right',
                }}
                label={strings.BATCHES_SELECTED}
              />
            </Grid>
            <Grid
              sx={{
                padding: theme.spacing(2, 0, 0),
              }}
            >
              <Textfield
                display
                preserveNewlines
                id='speciesSelected'
                type='textarea'
                value={batchSpeciesNames.join(', ')}
                truncateConfig={{
                  maxHeight: 80,
                  showMoreText: strings.SEE_MORE,
                  showLessText: strings.SEE_LESS,
                  alignment: 'right',
                }}
                label={strings.SPECIES_SELECTED}
              />
            </Grid>
            <Grid
              sx={{
                padding: theme.spacing(4, 0, 0),
              }}
            >
              <FormControl>
                <FormLabel
                  sx={{
                    color: theme.palette.TwClrTxtSecondary,
                    fontSize: '14px',
                    '&.MuiFormLabel-root.Mui-focused': {
                      color: theme.palette.TwClrTxtSecondary,
                    },
                  }}
                >
                  {strings.PURPOSE_REQUIRED}
                </FormLabel>
                <RadioGroup name='radio-buttons-purpose' value={localRecord.purpose} onChange={onChangePurpose}>
                  {!contributor && (
                    <FormControlLabel
                      value={OUTPLANT}
                      control={<Radio />}
                      label={getOutplantLabel()}
                      disabled={outplantDisabled}
                    />
                  )}
                  <FormControlLabel
                    value={NURSERY_TRANSFER}
                    control={<Radio />}
                    label={getNurseryTransferLabel()}
                    disabled={nurseryTransferDisabled}
                  />
                  <FormControlLabel value={DEAD} control={<Radio />} label={strings.DEAD} />
                  <Grid
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: theme.spacing(1),
                    }}
                  >
                    <FormControlLabel value={OTHER} control={<Radio />} label={strings.OTHER_COLON} />
                    <WithdrawalCustomPurposeSelector
                      type='Nursery'
                      value={localRecord.customPurpose ?? ''}
                      disabled={localRecord.purpose !== OTHER}
                      onChange={(customPurpose) => {
                        updatePurpose(OTHER);
                        updateField('customPurpose', customPurpose);
                      }}
                      onBusyChange={setIsCustomPurposeBusy}
                      sx={{ flex: '0 1 240px', textAlign: 'left' }}
                    />
                  </Grid>
                </RadioGroup>
              </FormControl>
            </Grid>

            <Grid
              sx={{
                display: 'flex',
              }}
            >
              <Grid sx={{ marginTop: theme.spacing(2) }} size={12}>
                <Dropdown
                  id='fromFacilityId'
                  placeholder={strings.SELECT}
                  label={strings.FROM_NURSERY_REQUIRED}
                  selectedValue={selectedNursery?.id.toString() || ''}
                  options={nurseriesOptions}
                  onChange={(newValue) => onChangeFromNursery(newValue)}
                  fullWidth={true}
                  errorText={fieldsErrors.fromFacilityId}
                />
              </Grid>
            </Grid>

            {isNurseryTransfer && (
              <Grid
                sx={{
                  display: 'flex',
                  flexDirection: isMobile ? 'column' : 'row',
                }}
              >
                <Grid sx={{ marginTop: theme.spacing(2) }} size={12}>
                  <Dropdown
                    id='destinationFacilityId'
                    placeholder={strings.SELECT}
                    label={strings.TO_NURSERY_REQUIRED}
                    selectedValue={localRecord.destinationFacilityId?.toString()}
                    options={destinationNurseriesOptions}
                    onChange={(value) => updateField('destinationFacilityId', value)}
                    errorText={fieldsErrors.destinationFacilityId}
                    fullWidth={true}
                  />
                </Grid>
              </Grid>
            )}

            {!isSingleBatch && (availableProjects || []).length > 0 && (
              <Grid
                sx={{
                  display: 'flex',
                  flexDirection: isMobile ? 'column' : 'row',
                }}
              >
                <Grid sx={{ marginTop: theme.spacing(2) }} size={12}>
                  <ProjectsDropdown<{ projectId?: number }>
                    availableProjects={availableProjects}
                    label={strings.PROJECT}
                    record={projectRecord}
                    setRecord={(setFn) => {
                      const nextRecord = setFn(projectRecord);
                      setProjectRecord(nextRecord);
                      if (nextRecord.projectId) {
                        setFilterProjectId(nextRecord.projectId);
                      }
                    }}
                  />
                </Grid>
              </Grid>
            )}

            {isOutplant && (
              <>
                <Divisor mt={3} />
                <Grid>
                  <Dropdown
                    id='plantingSiteId'
                    placeholder={strings.SELECT}
                    label={strings.TO_PLANTING_SITE_REQUIRED}
                    selectedValue={localRecord.plantingSiteId?.toString()}
                    options={getPlantingSitesOptions()}
                    onChange={(value) => onChangePlantingSite(value)}
                    fullWidth={true}
                    errorText={fieldsErrors.plantingSiteId}
                    tooltipTitle={
                      <a href={APP_PATHS.PLANTING_SITES} target='_blank' rel='noreferrer'>
                        {strings.VIEW_SITES_STRATA_SUBSTRATA}
                      </a>
                    }
                    selectStyles={{ optionsContainer: { maxHeight: '250px' } }}
                  />
                </Grid>
                {!!strata.length && (
                  <SubstratumSelector
                    strata={strata}
                    onStratumSelected={onChangeStratum}
                    onSubstratumSelected={onChangeSubstratum}
                    stratumError={fieldsErrors.stratumId}
                    substratumError={fieldsErrors.substratumId}
                    selectedSubstratum={selectedSubstratum}
                    selectedStratum={selectedStratum}
                  />
                )}
              </>
            )}
            <Grid
              sx={{
                display: 'flex',
                flexDirection: isMobile ? 'column' : 'row',
              }}
            >
              {isSingleBatch && isOutplant && (
                <>
                  <Grid sx={{ marginTop: theme.spacing(2), marginRight: theme.spacing(2) }} size={gridSize()}>
                    <Textfield
                      label={strings.WITHDRAW_QUANTITY_REQUIRED}
                      id='withdrawnQuantity'
                      onChange={(value: unknown) => setWithdrawnQuantity(value as number)}
                      type='number'
                      value={withdrawnQuantity}
                      errorText={fieldsErrors.withdrawnQuantity}
                      sx={{
                        '&> #withdrawnQuantity': {
                          height: '44px',
                        },
                      }}
                    />
                  </Grid>
                  <Grid
                    size={gridSize()}
                    sx={{
                      paddingLeft: isMobile ? 0 : 1,
                      marginTop: theme.spacing(2),
                    }}
                  >
                    <Textfield
                      label={strings.TOTAL_READY_TO_PLANT_QUANTITY}
                      id='totalReadyQuantity'
                      type='number'
                      value={numberFormatter.format(totalReadyQuantity)}
                      display={true}
                    />
                  </Grid>
                </>
              )}
            </Grid>
            <>
              {isSingleBatch && !isOutplant && (
                <>
                  <Grid
                    sx={{
                      display: 'flex',
                      flexDirection: isMobile ? 'column' : 'row',
                    }}
                  >
                    <Grid sx={{ marginTop: theme.spacing(2) }} size={gridSize()}>
                      <Textfield
                        label={strings
                          .formatString(
                            strings.GERMINATION_ESTABLISHMENT_QUANTITY_REMAINING,
                            String(batches[0].germinatingQuantity)
                          )
                          .toString()}
                        id='germinatingQuantityWithdrawn'
                        onChange={(value: unknown) => setGerminatingQuantityWithdrawn(value as number)}
                        type='number'
                        value={germinatingQuantityWithdrawn}
                        tooltipTitle={strings.TOOLTIP_GERMINATION_ESTABLISHMENT_QUANTITY}
                        errorText={fieldsErrors.germinatingQuantityWithdrawn}
                        required
                        sx={{
                          '&> #germinatingQuantityWithdrawn': {
                            height: '44px',
                          },
                        }}
                      />
                    </Grid>
                  </Grid>

                  <Grid
                    sx={{
                      display: 'flex',
                      flexDirection: isMobile ? 'column' : 'row',
                    }}
                  >
                    <Grid
                      size={gridSize()}
                      sx={{
                        paddingRight: isMobile ? 0 : 1,
                        marginTop: theme.spacing(2),
                      }}
                    >
                      <Textfield
                        label={strings
                          .formatString(
                            strings.ACTIVE_GROWTH_QUANTITY_REMAINING,
                            String(batches[0].activeGrowthQuantity)
                          )
                          .toString()}
                        id='activeGrowthQuantityWithdrawn'
                        onChange={(value: unknown) => setActiveGrowthQuantityWithdrawn(value as number)}
                        type='number'
                        value={activeGrowthQuantityWithdrawn}
                        tooltipTitle={strings.TOOLTIP_ACTIVE_GROWTH_QUANTITY}
                        errorText={fieldsErrors.activeGrowthQuantityWithdrawn}
                        required
                        sx={{
                          '&> #activeGrowthQuantityWithdrawn': {
                            height: '44px',
                          },
                        }}
                      />
                    </Grid>
                    {isNurseryTransfer && (
                      <Grid
                        size={gridSize()}
                        sx={{
                          paddingLeft: isMobile ? 0 : 1,
                          marginTop: theme.spacing(2),
                        }}
                      >
                        <DatePicker
                          id='readyByDate'
                          label={strings.ESTIMATED_READY_DATE}
                          aria-label={strings.ESTIMATED_READY_DATE}
                          value={localRecord.readyByDate}
                          onChange={(value) => onChangeDate('readyByDate', value, true)}
                          defaultTimeZone={timeZone}
                        />
                      </Grid>
                    )}
                  </Grid>

                  <Grid
                    sx={{
                      display: 'flex',
                      flexDirection: isMobile ? 'column' : 'row',
                    }}
                  >
                    <Grid sx={{ marginTop: theme.spacing(2) }} size={gridSize()}>
                      <Textfield
                        label={strings
                          .formatString(
                            strings.HARDENING_OFF_QUANTITY_REMAINING,
                            String(batches[0].hardeningOffQuantity)
                          )
                          .toString()}
                        id='hardeningOffQuantityWithdrawn'
                        onChange={(value: unknown) => setHardeningOffQuantityWithdrawn(value as number)}
                        type='number'
                        value={hardeningOffQuantityWithdrawn}
                        tooltipTitle={strings.TOOLTIP_HARDENING_OFF_QUANTITY}
                        errorText={fieldsErrors.hardeningOffQuantityWithdrawn}
                        required
                        sx={{
                          '&> #hardeningOffQuantityWithdrawn': {
                            height: '44px',
                          },
                        }}
                      />
                    </Grid>
                  </Grid>

                  <Grid
                    sx={{
                      display: 'flex',
                      flexDirection: isMobile ? 'column' : 'row',
                    }}
                  >
                    <Grid
                      size={gridSize()}
                      sx={{
                        paddingRight: 1,
                        marginTop: theme.spacing(2),
                      }}
                    >
                      <Textfield
                        label={strings
                          .formatString(strings.READY_TO_PLANT_QUANTITY_REMAINING, String(batches[0].readyQuantity))
                          .toString()}
                        id='readyQuantityWithdrawn'
                        onChange={(value: unknown) => setReadyQuantityWithdrawn(value as number)}
                        type='number'
                        value={readyQuantityWithdrawn}
                        tooltipTitle={strings.TOOLTIP_READY_TO_PLANT_QUANTITY}
                        errorText={fieldsErrors.readyQuantityWithdrawn}
                        required
                        sx={{
                          '&> #readyQuantityWithdrawn': {
                            height: '44px',
                          },
                        }}
                      />
                    </Grid>
                    <Grid
                      size={gridSize()}
                      sx={{
                        paddingLeft: isMobile ? 0 : 1,
                        marginTop: theme.spacing(2),
                      }}
                    >
                      <Textfield
                        label={strings.WITHDRAW_QUANTITY}
                        id='withdrawQuantity'
                        onChange={(value: unknown) => setWithdrawnQuantity(value as number)}
                        type='text'
                        value={numberFormatter.format(withdrawnQuantity)}
                        errorText={fieldsErrors.totalQuantityWithdrawn}
                        display={true}
                      />
                    </Grid>
                  </Grid>
                </>
              )}
              <Grid sx={{ marginTop: theme.spacing(2) }} size={gridSize()}>
                <DatePicker
                  id='withdrawnDate'
                  label={strings.WITHDRAW_DATE_REQUIRED}
                  aria-label={strings.WITHDRAW_DATE_REQUIRED}
                  value={localRecord.withdrawnDate}
                  onChange={(value) => onChangeDate('withdrawnDate', value)}
                  errorText={fieldsErrors.withdrawnDate}
                  defaultTimeZone={timeZone}
                />
              </Grid>
            </>
            <Grid sx={{ marginTop: theme.spacing(2) }} size={12}>
              <Textfield
                id='notes'
                value={localRecord.notes}
                onChange={(value) => updateField('notes', value)}
                type='textarea'
                label={strings.NOTES}
              />
            </Grid>
          </Grid>
        </Grid>
      </Container>
    </PageForm>
  );
}
