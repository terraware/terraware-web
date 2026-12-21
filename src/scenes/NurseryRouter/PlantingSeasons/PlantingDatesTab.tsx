import { type JSX, createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';

import { Box, Checkbox, Divider, IconButton, Typography, useTheme } from '@mui/material';
import { Button, Dropdown, DropdownItem, Icon, Tooltip } from '@terraware/web-components';
import { useDeviceInfo } from '@terraware/web-components/utils';
import { DateTime } from 'luxon';

import Card from 'src/components/common/Card';
import DatePicker from 'src/components/common/DatePicker';
import DialogBox from 'src/components/common/DialogBox/DialogBox';
import Link from 'src/components/common/Link';
import TextField from 'src/components/common/Textfield/Textfield';
import UnsavedChangesDialog from 'src/components/common/UnsavedChangesDialog';
import { APP_PATHS } from 'src/constants';
import { useOrganizationSpecies } from 'src/hooks/useOrganizationSpecies';
import { useLocalization, useOrganization } from 'src/providers';
import {
  PlantingSeasonPayload,
  ScheduledDatePayload,
  ScheduledPlantingDateSpeciesPayload,
  SpeciesTargetPayload,
  useCreateScheduledPlantingDateMutation,
  useDeleteScheduledPlantingDateMutation,
  useFulfillPlantingDateRequestMutation,
  useGetScheduledPlantingDatesQuery,
  useGetSpeciesTargetsQuery,
  useUpdateScheduledPlantingDateMutation,
} from 'src/queries/generated/plantingSeasons';
import {
  PlantingSitePayload,
  StratumResponsePayload,
  SubstratumResponsePayload,
} from 'src/queries/generated/plantingSites';
import {
  PlantingDateRequestStatus,
  useLazyGetScheduledPlantingDateWithdrawnTotalQuery,
  useListPlantingDateRequestStatusesQuery,
} from 'src/queries/search/plantingDateRequests';
import { useGetPlantingSeasonSpeciesSummaryQuery } from 'src/queries/search/plantingSeasons';
import strings from 'src/strings';
import { Species } from 'src/types/Species';
import { getMediumDate } from 'src/utils/dateFormatter';
import { isManagerOrHigher } from 'src/utils/organization';
import { getAvailableToSchedule } from 'src/utils/plantingSeasonQuantities';
import useSnackbar from 'src/utils/useSnackbar';

import DeletePlantingDateModal from './DeletePlantingDateModal';
import MarkPlantingDateFulfilledModal from './MarkPlantingDateFulfilledModal';
import PlantingDateRequestStatusBadge from './PlantingDateRequestStatusBadge';
import PlantingSeasonEventLog from './PlantingSeasonEventLog';
import SaveAndNotifyNurseryModal from './SaveAndNotifyNurseryModal';

type PlantingDatesTabProps = {
  plantingSeason: PlantingSeasonPayload;
  plantingSite: PlantingSitePayload;
};

type EditingState = { mode: 'add' } | { mode: 'edit'; scheduledDate: ScheduledDatePayload };

const compareSpeciesScientificNames = (
  speciesById: Map<number, Species>,
  firstSpeciesId: number,
  secondSpeciesId: number
): number => {
  const firstName = speciesById.get(firstSpeciesId)?.scientificName ?? `#${firstSpeciesId}`;
  const secondName = speciesById.get(secondSpeciesId)?.scientificName ?? `#${secondSpeciesId}`;
  return firstName.localeCompare(secondName) || firstSpeciesId - secondSpeciesId;
};

const PlantingDatesTab = ({ plantingSeason, plantingSite }: PlantingDatesTabProps): JSX.Element => {
  const theme = useTheme();
  const { isMobile } = useDeviceInfo();
  const { selectedOrganization } = useOrganization();
  const { species } = useOrganizationSpecies();
  const { data: scheduledDatesData } = useGetScheduledPlantingDatesQuery(plantingSeason.id);
  const { data: speciesTargetsData } = useGetSpeciesTargetsQuery(plantingSeason.id);
  const { data: speciesSummary } = useGetPlantingSeasonSpeciesSummaryQuery(plantingSeason.id);
  const { data: requestStatusesByDate } = useListPlantingDateRequestStatusesQuery({
    plantingSeasonId: plantingSeason.id,
  });

  const [editing, setEditing] = useState<EditingState | undefined>();

  const readOnly = plantingSeason.status === 'Closed' || !isManagerOrHigher(selectedOrganization);
  const scheduledDates = useMemo(() => scheduledDatesData?.scheduledDates ?? [], [scheduledDatesData?.scheduledDates]);
  const speciesTargets = useMemo(() => speciesTargetsData?.targets ?? [], [speciesTargetsData?.targets]);
  const allocatedBySpecies = useMemo(() => {
    const map = new Map<number, number>();
    scheduledDates.forEach((scheduledDate) => {
      scheduledDate.species.forEach((s) => {
        map.set(s.speciesId, s.allocatedQuantity);
      });
    });
    speciesSummary?.forEach((row) => {
      map.set(row.speciesId, row.allocated);
    });
    return map;
  }, [scheduledDates, speciesSummary]);
  const mobileAddDateButtonSx = isMobile
    ? {
        borderRadius: '28px',
        borderWidth: '2px',
        fontSize: '16px',
        fontWeight: 600,
        justifyContent: 'center',
        minHeight: '52px',
        width: '100%',
      }
    : undefined;

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        gap: theme.spacing(3),
      }}
    >
      <Card flushMobile style={{ display: 'flex', flexDirection: 'column', flexGrow: 1 }} radius='8px'>
        {scheduledDates.length === 0 && !editing ? (
          <EmptyState onAdd={() => setEditing({ mode: 'add' })} readOnly={readOnly} />
        ) : (
          <>
            <Box
              sx={{
                display: 'flex',
                flexDirection: isMobile ? 'column' : 'row',
                alignItems: isMobile ? 'stretch' : 'center',
                justifyContent: 'space-between',
                gap: isMobile ? theme.spacing(3) : theme.spacing(2),
                marginBottom: theme.spacing(2),
              }}
            >
              <Typography
                color={theme.palette.TwClrTxtSecondary}
                sx={{
                  fontSize: isMobile ? '16px' : '14px',
                  lineHeight: isMobile ? '24px' : undefined,
                }}
              >
                {strings.PLANTING_DATES_TAB_DESCRIPTION}
              </Typography>
              {!editing && !readOnly && (
                <Button
                  icon='plus'
                  label={strings.ADD_DATE}
                  onClick={() => setEditing({ mode: 'add' })}
                  priority='secondary'
                  type='productive'
                  size={isMobile ? 'medium' : undefined}
                  sx={mobileAddDateButtonSx ?? { flexShrink: 0, whiteSpace: 'nowrap', '& svg': { flexShrink: 0 } }}
                />
              )}
            </Box>
            {editing && !readOnly ? (
              <PlantingDateForm
                key={editing.mode === 'edit' ? editing.scheduledDate.scheduledPlantingDateId : 'new'}
                plantingSeason={plantingSeason}
                plantingSite={plantingSite}
                species={species}
                speciesTargets={speciesTargets}
                scheduledDates={scheduledDates}
                allocatedBySpecies={allocatedBySpecies}
                editingScheduledDate={editing.mode === 'edit' ? editing.scheduledDate : undefined}
                existingRequest={
                  editing.mode === 'edit' && requestStatusesByDate?.[editing.scheduledDate.date] !== undefined
                }
                onClose={() => setEditing(undefined)}
              />
            ) : (
              <Box>
                <Divider />
                {scheduledDates.map((scheduledDate) => (
                  <PlantingDateListItem
                    key={scheduledDate.scheduledPlantingDateId}
                    scheduledDate={scheduledDate}
                    plantingSeasonId={plantingSeason.id}
                    plantingSite={plantingSite}
                    requestStatus={requestStatusesByDate?.[scheduledDate.date]}
                    requestStatusKnown={requestStatusesByDate !== undefined}
                    onEdit={() => setEditing({ mode: 'edit', scheduledDate })}
                    readOnly={readOnly}
                  />
                ))}
              </Box>
            )}
          </>
        )}
      </Card>
      <PlantingSeasonEventLog plantingSeasonId={plantingSeason.id} />
    </Box>
  );
};

const EmptyState = ({ onAdd, readOnly }: { onAdd: () => void; readOnly: boolean }): JSX.Element => {
  const theme = useTheme();
  const { isMobile } = useDeviceInfo();
  const { strings: localizedStrings } = useLocalization();
  const mobileAddPlantingDateButtonSx = isMobile
    ? {
        borderRadius: '28px',
        borderWidth: '2px',
        fontSize: '16px',
        fontWeight: 600,
        justifyContent: 'center',
        minHeight: '52px',
        width: '100%',
      }
    : undefined;

  if (isMobile) {
    return (
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'stretch',
          gap: theme.spacing(3),
        }}
      >
        <Typography
          color={theme.palette.TwClrTxtSecondary}
          sx={{
            fontSize: '16px',
            lineHeight: '24px',
          }}
        >
          {localizedStrings.PLANTING_DATES_TAB_DESCRIPTION}
        </Typography>
        <Typography
          color={theme.palette.TwClrBaseBlack}
          sx={{
            fontSize: '16px',
          }}
        >
          {localizedStrings.NO_PLANTING_DATES_SCHEDULED}
        </Typography>
        {!readOnly && (
          <Button
            icon='plus'
            label={localizedStrings.ADD_PLANTING_DATE}
            onClick={onAdd}
            priority='secondary'
            type='productive'
            size='medium'
            sx={mobileAddPlantingDateButtonSx}
          />
        )}
      </Box>
    );
  }

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: theme.spacing(6),
        gap: theme.spacing(2),
      }}
    >
      <Box component='img' src='/assets/calendar.svg' alt='' sx={{ width: 64, height: 64 }} />
      <Typography
        color={theme.palette.TwClrBaseBlack}
        sx={{
          fontSize: '16px',
        }}
      >
        {localizedStrings.NO_PLANTING_DATES_SCHEDULED}
      </Typography>
      {!readOnly && <Button icon='plus' label={localizedStrings.ADD_PLANTING_DATE} onClick={onAdd} size='medium' />}
    </Box>
  );
};

type PlantingDateListItemProps = {
  scheduledDate: ScheduledDatePayload;
  plantingSeasonId: number;
  plantingSite: PlantingSitePayload;
  requestStatus?: PlantingDateRequestStatus;
  requestStatusKnown: boolean;
  onEdit: () => void;
  readOnly: boolean;
};

const PlantingDateListItem = ({
  scheduledDate,
  plantingSeasonId,
  plantingSite,
  requestStatus,
  requestStatusKnown,
  onEdit,
  readOnly,
}: PlantingDateListItemProps): JSX.Element => {
  const theme = useTheme();
  const { activeLocale } = useLocalization();
  const { isMobile } = useDeviceInfo();
  const snackbar = useSnackbar();
  const [fulfillDialogOpen, setFulfillDialogOpen] = useState(false);
  const [fulfillPlantingDateRequest, { isLoading: fulfilling }] = useFulfillPlantingDateRequestMutation();

  const canMarkFulfilled = !readOnly && requestStatus !== undefined && requestStatus !== 'Fulfilled';

  const onMarkFulfilled = async () => {
    try {
      await fulfillPlantingDateRequest({
        plantingSeasonId,
        scheduledPlantingDateId: scheduledDate.scheduledPlantingDateId,
      }).unwrap();
      setFulfillDialogOpen(false);
    } catch (e) {
      if ((e as { status?: number })?.status === 409) {
        snackbar.toastError(strings.PLANTING_DATE_ALREADY_FULFILLED);
      } else {
        snackbar.toastError();
      }
    }
  };

  const totalPlants = scheduledDate.species.reduce((sum, s) => sum + s.quantity, 0);
  const distinctSpecies = new Set(scheduledDate.species.map((s) => s.speciesId)).size;
  const mobileActionButtonSx = useMemo(
    () =>
      isMobile
        ? {
            borderRadius: '28px',
            borderWidth: '2px',
            fontSize: '16px',
            fontWeight: 600,
            justifyContent: 'center',
            minHeight: '44px',
            width: '100%',
          }
        : undefined,
    [isMobile]
  );

  const { strataNames, substrataNames } = useMemo(() => {
    const substratumIds = new Set(scheduledDate.species.map((s) => s.substratumId));
    const strataSet = new Set<string>();
    const substrataSet = new Set<string>();
    (plantingSite.strata ?? []).forEach((stratum) => {
      stratum.substrata.forEach((substratum) => {
        if (substratumIds.has(substratum.id)) {
          strataSet.add(stratum.name);
          substrataSet.add(substratum.name);
        }
      });
    });
    return { strataNames: [...strataSet], substrataNames: [...substrataSet] };
  }, [scheduledDate, plantingSite]);

  const locationNamesList = (names: string[], twoColumn = false) => {
    if (names.length === 0) {
      return (
        <Typography
          sx={{
            fontSize: '14px',
          }}
        >
          {'-'}
        </Typography>
      );
    }

    if (!twoColumn) {
      return names.map((name) => (
        <Typography
          key={name}
          color={theme.palette.TwClrTxtSecondary}
          sx={{
            fontSize: '14px',
            fontWeight: 600,
          }}
        >
          {name}
        </Typography>
      ));
    }

    return (
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {Array.from({ length: Math.ceil(names.length / 2) }, (_, i) => {
          const pair = names.slice(i * 2, i * 2 + 2);
          return (
            <Box
              key={i}
              sx={{
                display: 'flex',
                gap: '8px',
                flexWrap: 'wrap',
              }}
            >
              {pair.map((name) => (
                <Typography
                  key={name}
                  color={theme.palette.TwClrTxtSecondary}
                  sx={{
                    fontSize: '14px',
                    fontWeight: 600,
                  }}
                >
                  {name}
                </Typography>
              ))}
            </Box>
          );
        })}
      </Box>
    );
  };

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: isMobile ? 'column' : 'row',
        alignItems: isMobile ? 'flex-start' : 'center',
        gap: theme.spacing(2),
        padding: theme.spacing(2),
        borderBottom: `1px solid ${theme.palette.TwClrBrdrTertiary}`,
      }}
    >
      <Box
        sx={{
          flex: 1,
        }}
      >
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: theme.spacing(1),
            flexWrap: 'wrap',
          }}
        >
          <Typography
            sx={{
              fontSize: '20px',
              fontWeight: 600,
            }}
          >
            {getMediumDate(scheduledDate.date, activeLocale)}
          </Typography>
          {requestStatusKnown && (
            <Box
              sx={{
                paddingLeft: 2,
              }}
            >
              <PlantingDateRequestStatusBadge status={requestStatus} />
            </Box>
          )}
        </Box>
        <Typography
          color={theme.palette.TwClrTxtSecondary}
          sx={{
            fontSize: '16px',
          }}
        >
          {strings.formatString(strings.X_SPECIES_Y_PLANTS, distinctSpecies, totalPlants).toString()}
        </Typography>
      </Box>
      <Box
        sx={{
          flex: 1,
          width: isMobile ? '100%' : undefined,
          display: 'flex',
          flexDirection: isMobile ? 'column' : 'row',
          gap: isMobile ? theme.spacing(0.75) : theme.spacing(2),
        }}
      >
        <Typography
          color={theme.palette.TwClrTxtSecondary}
          sx={{
            fontSize: '14px',
          }}
        >
          {strings.STRATA_LABEL}
        </Typography>
        <Box>{locationNamesList(strataNames)}</Box>
      </Box>
      <Box
        sx={{
          flex: 1,
          width: isMobile ? '100%' : undefined,
          display: 'flex',
          flexDirection: isMobile ? 'column' : 'row',
          gap: isMobile ? theme.spacing(0.75) : theme.spacing(2),
        }}
      >
        <Typography
          color={theme.palette.TwClrTxtSecondary}
          sx={{
            fontSize: '14px',
          }}
        >
          {strings.SUBSTRATA_LABEL}
        </Typography>
        <Box>{locationNamesList(substrataNames, !isMobile)}</Box>
      </Box>
      {/* Sharing the row evenly with the other columns keeps the strata and substrata aligned
          down the list whether or not a row offers the Mark Fulfilled button. */}
      <Box
        sx={{
          display: 'flex',
          flexDirection: isMobile ? 'column' : 'row',
          alignItems: 'flex-start',
          flex: isMobile ? undefined : 1,
          justifyContent: isMobile ? undefined : 'flex-end',
          width: isMobile ? '100%' : undefined,
          gap: theme.spacing(isMobile ? 1.5 : 1),
        }}
      >
        {canMarkFulfilled && (
          <Button
            label={strings.MARK_FULFILLED}
            onClick={() => setFulfillDialogOpen(true)}
            priority='secondary'
            type='productive'
            size={isMobile ? 'medium' : undefined}
            sx={mobileActionButtonSx}
          />
        )}
        {!readOnly && (
          <Button
            icon='iconEdit'
            label={strings.EDIT}
            onClick={onEdit}
            priority='secondary'
            type='productive'
            size={isMobile ? 'medium' : undefined}
            sx={mobileActionButtonSx}
          />
        )}
      </Box>
      {fulfillDialogOpen && (
        <MarkPlantingDateFulfilledModal
          open={true}
          busy={fulfilling}
          onClose={() => setFulfillDialogOpen(false)}
          onConfirm={() => void onMarkFulfilled()}
        />
      )}
    </Box>
  );
};

type PlantingDateFormProps = {
  plantingSeason: PlantingSeasonPayload;
  plantingSite: PlantingSitePayload;
  species: Species[];
  speciesTargets: SpeciesTargetPayload[];
  scheduledDates: ScheduledDatePayload[];
  allocatedBySpecies: Map<number, number>;
  editingScheduledDate?: ScheduledDatePayload;
  existingRequest: boolean;
  onClose: () => void;
};

type SpeciesDraft = {
  id: string;
  speciesId?: number;
  quantity: number;
  quantityInput?: string;
  allocatedQuantity?: number;
  isNew?: boolean;
};
type SubstratumDraft = { selected: boolean; species: SpeciesDraft[]; speciesInitialized?: boolean };

const HasUnsavedPlantingDateChanges = createContext(false);
HasUnsavedPlantingDateChanges.displayName = 'HasUnsavedPlantingDateChanges';

const getSpeciesDraftQuantity = (draft: SpeciesDraft): number =>
  Math.max(0, Number(draft.quantityInput ?? draft.quantity));

const quantityExceedsAvailableToSchedule = (quantity: number, availableToSchedule: number): boolean =>
  !Number.isNaN(quantity) && quantity > availableToSchedule;

const submitQuantityOnEnter = (key: string) => {
  if (key === 'Enter' && document.activeElement instanceof HTMLElement) {
    document.activeElement.blur();
  }
};

const getTargetQuantityRemaining = (targetQuantity: number, scheduled: number): number =>
  Math.max(0, targetQuantity - scheduled);

const getSpeciesTableGridColumns = (isMobile: boolean): string =>
  isMobile ? '260px 120px 176px minmax(132px, 1fr) 40px' : '260px 160px 176px minmax(132px, 1fr) 40px';

const quantityTextFieldSx = {
  width: '100px',
  maxWidth: '100%',
  minWidth: 0,
  '& .textfield-error-text': {
    minWidth: 0,
  },
};

const addSpeciesQuantityTextFieldSx = {
  ...quantityTextFieldSx,
  '&& .textfield-label': {
    display: 'none',
    height: 0,
    lineHeight: 0,
    margin: 0,
    marginBottom: 0,
  },
};

const PlantingDateForm = ({
  plantingSeason,
  plantingSite,
  species,
  speciesTargets,
  scheduledDates,
  allocatedBySpecies,
  editingScheduledDate,
  existingRequest,
  onClose,
}: PlantingDateFormProps): JSX.Element => {
  const theme = useTheme();
  const snackbar = useSnackbar();
  const { strings: localizedStrings } = useLocalization();
  const { selectedOrganization } = useOrganization();
  const { isMobile } = useDeviceInfo();
  const [createScheduledPlantingDate, { isLoading: isCreating }] = useCreateScheduledPlantingDateMutation();
  const [updateScheduledPlantingDate, { isLoading: isUpdating }] = useUpdateScheduledPlantingDateMutation();
  const [deleteScheduledPlantingDate, { isLoading: isDeleting }] = useDeleteScheduledPlantingDateMutation();
  const [getWithdrawnTotal, { isFetching: isCheckingWithdrawals }] =
    useLazyGetScheduledPlantingDateWithdrawnTotalQuery();

  const isSaving = isCreating || isUpdating || isDeleting;
  const isEditing = editingScheduledDate !== undefined;

  const timeZoneId = useMemo(() => selectedOrganization?.timeZone ?? 'Etc/UTC', [selectedOrganization]);

  const [date, setDate] = useState<string>(editingScheduledDate?.date ?? '');
  const [substrataDrafts, setSubstrataDrafts] = useState<Record<number, SubstratumDraft>>(() => {
    const drafts: Record<number, SubstratumDraft> = {};
    if (editingScheduledDate) {
      editingScheduledDate.species.forEach((s) => {
        const existing = drafts[s.substratumId] ?? { selected: true, species: [], speciesInitialized: true };
        existing.selected = true;
        existing.speciesInitialized = true;
        existing.species.push({
          id: `${s.substratumId}-${s.speciesId}`,
          speciesId: s.speciesId,
          quantity: s.quantity,
          allocatedQuantity: s.allocatedQuantity,
        });
        drafts[s.substratumId] = existing;
      });
    }
    return drafts;
  });
  const [validate, setValidate] = useState(false);
  const isDuplicateDate = useMemo(
    () =>
      !!date &&
      scheduledDates.some(
        (scheduledDate) =>
          scheduledDate.date === date &&
          scheduledDate.scheduledPlantingDateId !== editingScheduledDate?.scheduledPlantingDateId
      ),
    [date, scheduledDates, editingScheduledDate]
  );
  const [notifyModalOpen, setNotifyModalOpen] = useState(false);
  const [notSetWarningOpen, setNotSetWarningOpen] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [hasRecordedWithdrawals, setHasRecordedWithdrawals] = useState(false);

  const mobileFooterButtonSx = isMobile
    ? {
        borderRadius: '28px',
        borderWidth: '2px',
        fontSize: '16px',
        fontWeight: 600,
        justifyContent: 'center',
        margin: 0,
        minHeight: '52px',
        width: '100%',
      }
    : undefined;
  const tooltipButtonWrapperStyle = isMobile ? { display: 'block', width: '100%' } : undefined;

  const selectedSpeciesQuantities = useMemo(() => {
    const quantities: number[] = [];
    Object.values(substrataDrafts).forEach((draft) => {
      if (!draft.selected) {
        return;
      }
      draft.species.forEach((s) => {
        if (s.speciesId === undefined) {
          return;
        }
        quantities.push(getSpeciesDraftQuantity(s));
      });
    });
    return quantities;
  }, [substrataDrafts]);

  const hasNotSetSpecies = useMemo(() => selectedSpeciesQuantities.some((q) => q <= 0), [selectedSpeciesQuantities]);
  const hasAnySpeciesWithQuantity = useMemo(
    () => selectedSpeciesQuantities.some((q) => q > 0),
    [selectedSpeciesQuantities]
  );

  const saveTooltip = isSaving
    ? localizedStrings.SAVING
    : isDuplicateDate
      ? localizedStrings.PLANTING_DATE_ALREADY_SCHEDULED
      : existingRequest
        ? localizedStrings.CHANGES_WONT_BE_SENT_TO_NURSERY
        : localizedStrings.SAVES_DATE_AS_PLAN_ONLY;
  const scheduledThisDateBySpecies = useMemo(() => {
    const map = new Map<number, number>();
    Object.values(substrataDrafts).forEach((draft) => {
      if (!draft.selected) {
        return;
      }
      draft.species.forEach((s) => {
        if (s.speciesId === undefined) {
          return;
        }
        const quantity = getSpeciesDraftQuantity(s);
        map.set(s.speciesId, (map.get(s.speciesId) ?? 0) + (Number.isNaN(quantity) ? 0 : quantity));
      });
    });
    return map;
  }, [substrataDrafts]);

  const { draftSpeciesCount, draftTotalPlants } = useMemo(() => {
    let speciesCount = 0;
    let totalPlants = 0;
    scheduledThisDateBySpecies.forEach((quantity) => {
      if (quantity > 0) {
        speciesCount += 1;
        totalPlants += quantity;
      }
    });
    return { draftSpeciesCount: speciesCount, draftTotalPlants: totalPlants };
  }, [scheduledThisDateBySpecies]);

  const updateSubstratum = (substratumId: number, updater: (draft: SubstratumDraft) => SubstratumDraft) => {
    setSubstrataDrafts((prev) => ({
      ...prev,
      [substratumId]: updater(prev[substratumId] ?? { selected: false, species: [] }),
    }));
  };

  const speciesPayload = useMemo<ScheduledPlantingDateSpeciesPayload[]>(() => {
    return Object.entries(substrataDrafts).flatMap(([substratumIdStr, draft]) => {
      if (!draft.selected) {
        return [];
      }
      const substratumId = Number(substratumIdStr);
      return draft.species.flatMap((s) => {
        const quantity = getSpeciesDraftQuantity(s);
        if (s.speciesId === undefined || Number.isNaN(quantity) || quantity <= 0) {
          return [];
        }
        return [
          {
            quantity,
            speciesId: s.speciesId,
            substratumId,
          },
        ];
      });
    });
  }, [substrataDrafts]);

  const savedSpecies = editingScheduledDate?.species ?? [];
  const hasUnsavedChanges =
    date !== (editingScheduledDate?.date ?? '') ||
    speciesPayload.length !== savedSpecies.length ||
    speciesPayload.some(
      ({ quantity, speciesId, substratumId }) =>
        !savedSpecies.some(
          (saved) => saved.substratumId === substratumId && saved.speciesId === speciesId && saved.quantity === quantity
        )
    ) ||
    Object.values(substrataDrafts).some(
      (draft) =>
        draft.selected &&
        draft.species.some((s) => (!isEditing || s.speciesId === undefined) && !!s.quantityInput?.trim())
    );

  const performSave = async (notifyOptions?: { note: string }) => {
    if (!date) {
      setValidate(true);
      return false;
    }
    if (isDuplicateDate) {
      return false;
    }
    const payload = {
      date,
      species: speciesPayload,
      ...(notifyOptions
        ? {
            createNurseryRequest: true,
            ...(notifyOptions.note ? { nurseryRequestNotes: notifyOptions.note } : {}),
          }
        : {}),
    };
    try {
      if (isEditing && editingScheduledDate) {
        await updateScheduledPlantingDate({
          plantingSeasonId: plantingSeason.id,
          scheduledPlantingDateId: editingScheduledDate.scheduledPlantingDateId,
          scheduledPlantingDateRequestPayload: payload,
        }).unwrap();
      } else {
        await createScheduledPlantingDate({
          plantingSeasonId: plantingSeason.id,
          scheduledPlantingDateRequestPayload: payload,
        }).unwrap();
      }
      return true;
    } catch (e) {
      if ((e as { status?: number })?.status === 409) {
        snackbar.toastError(strings.PLANTING_DATE_ALREADY_SCHEDULED);
      } else {
        snackbar.toastError();
      }
      return false;
    }
  };

  const onSave = async () => {
    if (!date) {
      setValidate(true);
      return;
    }
    if (hasNotSetSpecies) {
      setNotSetWarningOpen(true);
      return;
    }
    if (await performSave()) {
      onClose();
    }
  };

  const onSaveAndRequest = () => {
    if (hasNotSetSpecies) {
      setNotSetWarningOpen(true);
      return;
    }
    setNotifyModalOpen(true);
  };

  const onSaveAndNotify = async (note: string) => {
    if (await performSave({ note })) {
      setNotifyModalOpen(false);
      onClose();
    }
  };

  const openDeleteConfirmation = async () => {
    if (!editingScheduledDate) {
      return;
    }
    try {
      const withdrawnTotal = await getWithdrawnTotal({
        plantingSeasonId: plantingSeason.id,
        date: editingScheduledDate.date,
      }).unwrap();
      setHasRecordedWithdrawals(withdrawnTotal > 0);
    } catch (e) {
      setHasRecordedWithdrawals(false);
    }
    setConfirmingDelete(true);
  };

  const onDelete = async () => {
    if (!editingScheduledDate) {
      return;
    }
    try {
      await deleteScheduledPlantingDate({
        plantingSeasonId: plantingSeason.id,
        scheduledPlantingDateId: editingScheduledDate.scheduledPlantingDateId,
      }).unwrap();
      setConfirmingDelete(false);
      onClose();
    } catch (e) {
      snackbar.toastError();
    }
  };

  return (
    <Box
      sx={{
        backgroundColor: theme.palette.TwClrBgSecondary,
        borderRadius: '8px',
        padding: theme.spacing(2),
      }}
    >
      <Box
        sx={{
          maxWidth: '240px',
          marginBottom: theme.spacing(2),
        }}
      >
        <DatePicker
          id='plantingDate'
          aria-label='planting-date'
          label=''
          value={date}
          onDateChange={(value?: DateTime) => setDate(value?.toISODate() ?? '')}
          errorText={
            validate && !date
              ? localizedStrings.A_DATE_IS_REQUIRED
              : isDuplicateDate
                ? strings.PLANTING_DATE_ALREADY_SCHEDULED
                : ''
          }
          defaultTimeZone={timeZoneId}
        />
      </Box>

      <HasUnsavedPlantingDateChanges.Provider value={hasUnsavedChanges}>
        {(plantingSite.strata ?? []).map((stratum) => (
          <StratumDraftSection
            key={stratum.id}
            stratum={stratum}
            substrataDrafts={substrataDrafts}
            species={species}
            speciesTargets={speciesTargets}
            scheduledDates={scheduledDates}
            allocatedBySpecies={allocatedBySpecies}
            scheduledThisDateBySpecies={scheduledThisDateBySpecies}
            excludeScheduledDateId={editingScheduledDate?.scheduledPlantingDateId}
            onToggleSubstratum={(substratumId, selected) =>
              updateSubstratum(substratumId, (draft) => ({ ...draft, selected }))
            }
            onUpdateSubstratumSpecies={(substratumId, updater) =>
              updateSubstratum(substratumId, (draft) => ({
                ...draft,
                species: updater(draft.species),
                speciesInitialized: true,
              }))
            }
          />
        ))}
      </HasUnsavedPlantingDateChanges.Provider>

      <Box
        sx={{
          display: 'flex',
          flexDirection: isMobile ? 'column' : 'row',
          alignItems: isMobile ? 'stretch' : 'center',
          justifyContent: 'space-between',
          gap: isMobile ? theme.spacing(1.5) : theme.spacing(2),
          marginTop: theme.spacing(2),
        }}
      >
        <Typography
          color={theme.palette.TwClrTxt}
          sx={{
            fontSize: '16px',
          }}
        >
          {strings.formatString(strings.X_SPECIES_Y_PLANTS, draftSpeciesCount, draftTotalPlants).toString()}
        </Typography>
        <Box
          sx={{
            display: 'flex',
            flexDirection: isMobile ? 'column' : 'row',
            alignItems: isMobile ? 'stretch' : 'center',
            justifyContent: 'flex-end',
            gap: isMobile ? theme.spacing(1.5) : theme.spacing(1),
          }}
        >
          {isEditing && (
            <Button
              label={strings.DELETE}
              onClick={() => void openDeleteConfirmation()}
              priority='secondary'
              type='destructive'
              disabled={isSaving || isCheckingWithdrawals}
              size={isMobile ? 'medium' : undefined}
              sx={mobileFooterButtonSx}
            />
          )}
          <Button
            label={strings.CANCEL}
            onClick={onClose}
            priority='secondary'
            type='passive'
            disabled={isSaving}
            size={isMobile ? 'medium' : undefined}
            sx={mobileFooterButtonSx}
          />
          <Tooltip title={saveTooltip}>
            <span style={tooltipButtonWrapperStyle}>
              <Button
                label={strings.SAVE}
                onClick={() => void onSave()}
                priority='secondary'
                type={isMobile ? 'passive' : 'productive'}
                disabled={isSaving || isDuplicateDate}
                size={isMobile ? 'medium' : undefined}
                sx={mobileFooterButtonSx}
              />
            </span>
          </Tooltip>
          <Tooltip
            title={localizedStrings.SAVE_AND_REQUEST_TOOLTIP}
            slotProps={{ tooltip: { sx: { maxWidth: '262px' } } }}
          >
            <span style={tooltipButtonWrapperStyle}>
              <Button
                label={strings.SAVE_AND_REQUEST}
                onClick={onSaveAndRequest}
                disabled={isSaving || !date || isDuplicateDate || !hasAnySpeciesWithQuantity}
                priority={isMobile ? 'secondary' : 'primary'}
                size={isMobile ? 'medium' : undefined}
                sx={mobileFooterButtonSx}
              />
            </span>
          </Tooltip>
        </Box>
      </Box>

      {confirmingDelete && (
        <DeletePlantingDateModal
          open={true}
          hasRecordedWithdrawals={hasRecordedWithdrawals}
          busy={isDeleting}
          onClose={() => setConfirmingDelete(false)}
          onConfirm={() => void onDelete()}
        />
      )}

      {notifyModalOpen && (
        <SaveAndNotifyNurseryModal
          open={true}
          onClose={() => setNotifyModalOpen(false)}
          onConfirm={(note) => void onSaveAndNotify(note)}
          busy={isSaving}
        />
      )}

      {notSetWarningOpen && (
        <DialogBox
          open={true}
          onClose={() => setNotSetWarningOpen(false)}
          title={strings.PLANTING_DATE_QUANTITY_NOT_SET_TITLE}
          message={strings.PLANTING_DATE_QUANTITY_NOT_SET_WARNING}
          size='medium'
          skrim={true}
          middleButtons={[
            <Button
              key='close-not-set-warning'
              id='closeNotSetWarning'
              label={strings.OK}
              onClick={() => setNotSetWarningOpen(false)}
              size='medium'
            />,
          ]}
        />
      )}
    </Box>
  );
};

type StratumDraftSectionProps = {
  stratum: StratumResponsePayload;
  substrataDrafts: Record<number, SubstratumDraft>;
  species: Species[];
  speciesTargets: SpeciesTargetPayload[];
  scheduledDates: ScheduledDatePayload[];
  allocatedBySpecies: Map<number, number>;
  scheduledThisDateBySpecies: Map<number, number>;
  excludeScheduledDateId?: number;
  onToggleSubstratum: (substratumId: number, selected: boolean) => void;
  onUpdateSubstratumSpecies: (substratumId: number, updater: (species: SpeciesDraft[]) => SpeciesDraft[]) => void;
};

const StratumDraftSection = ({
  stratum,
  substrataDrafts,
  species,
  speciesTargets,
  scheduledDates,
  allocatedBySpecies,
  scheduledThisDateBySpecies,
  excludeScheduledDateId,
  onToggleSubstratum,
  onUpdateSubstratumSpecies,
}: StratumDraftSectionProps): JSX.Element => {
  const theme = useTheme();
  return (
    <Box
      sx={{
        marginBottom: theme.spacing(2),
      }}
    >
      <Typography
        color={theme.palette.TwClrTxt}
        sx={{
          fontSize: '16px',
          fontWeight: 600,
          marginBottom: theme.spacing(1),
        }}
      >
        {stratum.name}
      </Typography>
      {stratum.substrata.map((substratum) => (
        <SubstratumDraftSection
          key={substratum.id}
          substratum={substratum}
          draft={substrataDrafts[substratum.id]}
          species={species}
          speciesTargets={speciesTargets}
          scheduledDates={scheduledDates}
          allocatedBySpecies={allocatedBySpecies}
          scheduledThisDateBySpecies={scheduledThisDateBySpecies}
          excludeScheduledDateId={excludeScheduledDateId}
          onToggleSubstratum={onToggleSubstratum}
          onUpdateSubstratumSpecies={onUpdateSubstratumSpecies}
        />
      ))}
    </Box>
  );
};

type SubstratumDraftSectionProps = {
  substratum: SubstratumResponsePayload;
  draft?: SubstratumDraft;
  species: Species[];
  speciesTargets: SpeciesTargetPayload[];
  scheduledDates: ScheduledDatePayload[];
  allocatedBySpecies: Map<number, number>;
  scheduledThisDateBySpecies: Map<number, number>;
  excludeScheduledDateId?: number;
  onToggleSubstratum: (substratumId: number, selected: boolean) => void;
  onUpdateSubstratumSpecies: (substratumId: number, updater: (species: SpeciesDraft[]) => SpeciesDraft[]) => void;
};

const SubstratumDraftSection = ({
  substratum,
  draft,
  species,
  speciesTargets,
  scheduledDates,
  allocatedBySpecies,
  scheduledThisDateBySpecies,
  excludeScheduledDateId,
  onToggleSubstratum,
  onUpdateSubstratumSpecies,
}: SubstratumDraftSectionProps): JSX.Element => {
  const theme = useTheme();
  const selected = draft?.selected ?? false;
  const substratumSpecies = draft?.species ?? [];
  const speciesInitialized = draft?.speciesInitialized ?? false;

  // Pre-populate species rows from species targets when the substratum is selected
  useEffect(() => {
    if (!selected) {
      return;
    }
    if (speciesInitialized) {
      return;
    }
    if (substratumSpecies.length > 0) {
      return;
    }
    const targetsForSubstratum = speciesTargets.filter((t) => t.substratumId === substratum.id);
    if (targetsForSubstratum.length === 0) {
      return;
    }
    onUpdateSubstratumSpecies(substratum.id, () =>
      targetsForSubstratum.map((t) => ({
        id: `${substratum.id}-${t.speciesId}`,
        speciesId: t.speciesId,
        quantity: 0,
        allocatedQuantity: allocatedBySpecies.get(t.speciesId),
      }))
    );
  }, [
    allocatedBySpecies,
    selected,
    speciesInitialized,
    substratum.id,
    substratumSpecies.length,
    speciesTargets,
    onUpdateSubstratumSpecies,
  ]);

  const scheduledOtherBySpecies = useMemo(() => {
    const map = new Map<number, number>();
    scheduledDates.forEach((scheduledDate) => {
      if (scheduledDate.scheduledPlantingDateId === excludeScheduledDateId) {
        return;
      }
      scheduledDate.species.forEach((s) => {
        map.set(s.speciesId, (map.get(s.speciesId) ?? 0) + s.quantity);
      });
    });
    return map;
  }, [scheduledDates, excludeScheduledDateId]);

  const targetQuantityBySpecies = useMemo(() => {
    const map = new Map<number, number>();
    speciesTargets.forEach((target) => {
      if (target.substratumId === substratum.id) {
        map.set(target.speciesId, target.quantity);
      }
    });
    return map;
  }, [speciesTargets, substratum.id]);

  const scheduledOtherInSubstratumBySpecies = useMemo(() => {
    const map = new Map<number, number>();
    scheduledDates.forEach((scheduledDate) => {
      if (scheduledDate.scheduledPlantingDateId === excludeScheduledDateId) {
        return;
      }
      scheduledDate.species.forEach((s) => {
        if (s.substratumId !== substratum.id) {
          return;
        }
        map.set(s.speciesId, (map.get(s.speciesId) ?? 0) + s.quantity);
      });
    });
    return map;
  }, [scheduledDates, excludeScheduledDateId, substratum.id]);

  return (
    <Box
      sx={{
        marginBottom: theme.spacing(1),
      }}
    >
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: theme.spacing(1),
        }}
      >
        <Checkbox
          checked={selected}
          onChange={(e) => onToggleSubstratum(substratum.id, e.target.checked)}
          sx={{ padding: 0 }}
        />
        <Typography
          color={theme.palette.TwClrTxt}
          sx={{
            fontSize: '16px',
            fontWeight: 500,
          }}
        >
          {substratum.name}
        </Typography>
      </Box>
      {selected && (
        <Box
          sx={{
            marginTop: theme.spacing(1),
            backgroundColor: theme.palette.TwClrBg,
            borderRadius: '4px',
          }}
        >
          <SpeciesTable
            substratumId={substratum.id}
            substratumSpecies={substratumSpecies}
            species={species}
            allocatedBySpecies={allocatedBySpecies}
            scheduledOtherBySpecies={scheduledOtherBySpecies}
            scheduledThisDateBySpecies={scheduledThisDateBySpecies}
            targetQuantityBySpecies={targetQuantityBySpecies}
            scheduledOtherInSubstratumBySpecies={scheduledOtherInSubstratumBySpecies}
            onUpdateSubstratumSpecies={onUpdateSubstratumSpecies}
          />
        </Box>
      )}
    </Box>
  );
};

type SpeciesTableProps = {
  substratumId: number;
  substratumSpecies: SpeciesDraft[];
  species: Species[];
  allocatedBySpecies: Map<number, number>;
  scheduledOtherBySpecies: Map<number, number>;
  scheduledThisDateBySpecies: Map<number, number>;
  targetQuantityBySpecies: Map<number, number>;
  scheduledOtherInSubstratumBySpecies: Map<number, number>;
  onUpdateSubstratumSpecies: (substratumId: number, updater: (species: SpeciesDraft[]) => SpeciesDraft[]) => void;
};

const SpeciesTable = ({
  substratumId,
  substratumSpecies,
  species,
  allocatedBySpecies,
  scheduledOtherBySpecies,
  scheduledThisDateBySpecies,
  targetQuantityBySpecies,
  scheduledOtherInSubstratumBySpecies,
  onUpdateSubstratumSpecies,
}: SpeciesTableProps): JSX.Element => {
  const theme = useTheme();
  const { isMobile } = useDeviceInfo();
  const usedSpeciesIds = useMemo(
    () =>
      new Set(
        substratumSpecies.map((s) => s.speciesId).filter((speciesId): speciesId is number => speciesId !== undefined)
      ),
    [substratumSpecies]
  );
  const speciesById = useMemo(() => new Map(species.map((s) => [s.id, s])), [species]);
  const availableSpecies = useMemo(
    () =>
      species
        .filter((s) => !usedSpeciesIds.has(s.id))
        .sort((a, b) => compareSpeciesScientificNames(speciesById, a.id, b.id)),
    [species, speciesById, usedSpeciesIds]
  );
  const sortedSubstratumSpecies = useMemo(
    () =>
      substratumSpecies
        .filter((draft): draft is SpeciesDraft & { speciesId: number } => !draft.isNew && draft.speciesId !== undefined)
        .sort((a, b) => compareSpeciesScientificNames(speciesById, a.speciesId, b.speciesId)),
    [speciesById, substratumSpecies]
  );
  const newSpeciesDrafts = useMemo(() => substratumSpecies.filter((draft) => draft.isNew), [substratumSpecies]);

  const addSpeciesDraft = () => {
    onUpdateSubstratumSpecies(substratumId, (current) => [
      ...current,
      { id: `new-species-${crypto.randomUUID()}`, quantity: 0, quantityInput: '', isNew: true },
    ]);
  };

  return (
    <Box sx={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
      <Box
        sx={{
          minWidth: 'max-content',
        }}
      >
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: getSpeciesTableGridColumns(isMobile),
            columnGap: theme.spacing(2),
            padding: theme.spacing(1, 2),
            borderBottom: `1px solid ${theme.palette.TwClrBrdrTertiary}`,
          }}
        >
          <HeaderCell label={strings.SPECIES} />
          <HeaderCell label={strings.QUANTITY_TO_PLANT} tooltip={strings.QUANTITY_TO_PLANT_TOOLTIP} />
          <HeaderCell label={strings.AVAILABLE_TO_SCHEDULE} tooltip={strings.AVAILABLE_TO_SCHEDULE_TOOLTIP} />
          <HeaderCell label={strings.TARGET_QUANTITY_REMAINING} tooltip={strings.TARGET_QUANTITY_REMAINING_TOOLTIP} />
          <Box />
        </Box>
        {sortedSubstratumSpecies.map((draft, index) => (
          <SpeciesRow
            key={draft.id}
            substratumId={substratumId}
            draft={draft}
            index={index}
            species={species}
            allocated={draft.allocatedQuantity ?? allocatedBySpecies.get(draft.speciesId) ?? 0}
            scheduledOther={scheduledOtherBySpecies.get(draft.speciesId) ?? 0}
            scheduledThisDate={scheduledThisDateBySpecies.get(draft.speciesId) ?? 0}
            targetQuantity={targetQuantityBySpecies.get(draft.speciesId) ?? 0}
            scheduledOtherInSubstratum={scheduledOtherInSubstratumBySpecies.get(draft.speciesId) ?? 0}
            onUpdateSubstratumSpecies={onUpdateSubstratumSpecies}
          />
        ))}
        {newSpeciesDrafts.map((draft) => (
          <AddSpeciesRow
            key={draft.id}
            substratumId={substratumId}
            draft={draft}
            species={species}
            availableSpecies={availableSpecies}
            scheduledOtherBySpecies={scheduledOtherBySpecies}
            scheduledThisDateBySpecies={scheduledThisDateBySpecies}
            allocatedBySpecies={allocatedBySpecies}
            targetQuantityBySpecies={targetQuantityBySpecies}
            scheduledOtherInSubstratumBySpecies={scheduledOtherInSubstratumBySpecies}
            onChange={(updatedDraft) =>
              onUpdateSubstratumSpecies(substratumId, (current) =>
                current.map((currentDraft) => (currentDraft.id === draft.id ? updatedDraft : currentDraft))
              )
            }
            onRemove={() =>
              onUpdateSubstratumSpecies(substratumId, (current) =>
                current.filter((currentDraft) => currentDraft.id !== draft.id)
              )
            }
          />
        ))}
        <Box
          sx={{
            padding: theme.spacing(0, 2, 1, 0),
          }}
        >
          <Button
            icon='iconAdd'
            label={strings.ADD_SPECIES}
            onClick={addSpeciesDraft}
            priority='ghost'
            type='productive'
            disabled={availableSpecies.length === 0}
          />
        </Box>
      </Box>
    </Box>
  );
};

type AddSpeciesRowProps = {
  substratumId: number;
  draft: SpeciesDraft;
  species: Species[];
  availableSpecies: Species[];
  scheduledOtherBySpecies: Map<number, number>;
  scheduledThisDateBySpecies: Map<number, number>;
  allocatedBySpecies: Map<number, number>;
  targetQuantityBySpecies: Map<number, number>;
  scheduledOtherInSubstratumBySpecies: Map<number, number>;
  onChange: (draft: SpeciesDraft) => void;
  onRemove: () => void;
};

const AddSpeciesRow = ({
  substratumId,
  draft,
  species,
  availableSpecies,
  scheduledOtherBySpecies,
  scheduledThisDateBySpecies,
  allocatedBySpecies,
  targetQuantityBySpecies,
  scheduledOtherInSubstratumBySpecies,
  onChange,
  onRemove,
}: AddSpeciesRowProps): JSX.Element => {
  const theme = useTheme();
  const { isMobile } = useDeviceInfo();
  const { strings: localizedStrings } = useLocalization();
  const [quantityFocused, setQuantityFocused] = useState(false);
  const selectedSpeciesId = draft.speciesId;
  const allocated =
    selectedSpeciesId === undefined ? 0 : (draft.allocatedQuantity ?? allocatedBySpecies.get(selectedSpeciesId) ?? 0);
  const scheduledOther = selectedSpeciesId === undefined ? 0 : (scheduledOtherBySpecies.get(selectedSpeciesId) ?? 0);
  const quantity = draft.quantityInput ?? draft.quantity.toString();
  const parsedQuantity = getSpeciesDraftQuantity(draft);
  const quantityToValidate = Number.isNaN(parsedQuantity) ? 0 : parsedQuantity;
  const scheduledThisDate =
    selectedSpeciesId === undefined ? 0 : (scheduledThisDateBySpecies.get(selectedSpeciesId) ?? 0);
  const scheduledThisDateExcludingRow = Math.max(0, scheduledThisDate - quantityToValidate);
  const availableToSchedule = getAvailableToSchedule(allocated, scheduledOther + scheduledThisDate);
  const availableForValidation = getAvailableToSchedule(allocated, scheduledOther + scheduledThisDateExcludingRow);
  const targetQuantity = selectedSpeciesId === undefined ? 0 : (targetQuantityBySpecies.get(selectedSpeciesId) ?? 0);
  const scheduledOtherInSubstratum =
    selectedSpeciesId === undefined ? 0 : (scheduledOtherInSubstratumBySpecies.get(selectedSpeciesId) ?? 0);
  const targetQuantityRemaining = getTargetQuantityRemaining(
    targetQuantity,
    scheduledOtherInSubstratum + quantityToValidate
  );
  const belowMinimum = selectedSpeciesId !== undefined && quantity.trim() !== '' && quantityToValidate <= 0;
  const exceedsGoal =
    selectedSpeciesId !== undefined && quantityExceedsAvailableToSchedule(quantityToValidate, availableForValidation);
  const selectedSpecies = selectedSpeciesId === undefined ? undefined : species.find((s) => s.id === selectedSpeciesId);

  const options = useMemo<DropdownItem[]>(() => {
    const speciesOptions = selectedSpecies ? [selectedSpecies, ...availableSpecies] : availableSpecies;
    return speciesOptions.map((s) => ({
      label: s.scientificName,
      value: s.id,
    }));
  }, [availableSpecies, selectedSpecies]);

  const onSpeciesChange = (value: string | number) => {
    const speciesId = Number(value);
    onChange({
      ...draft,
      speciesId,
      allocatedQuantity: allocatedBySpecies.get(speciesId),
    });
  };

  const onQuantityChange = (value: unknown) => {
    const quantityInput = String(value ?? '');
    const parsed = getSpeciesDraftQuantity({ ...draft, quantityInput });
    onChange({
      ...draft,
      quantity: Number.isNaN(parsed) ? 0 : parsed,
      quantityInput,
    });
  };

  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: getSpeciesTableGridColumns(isMobile),
        alignItems: 'flex-start',
        columnGap: theme.spacing(2),
        padding: theme.spacing(1, 2),
      }}
    >
      <Box
        sx={{
          maxWidth: '100%',
          width: '260px',
        }}
      >
        <Dropdown
          id={`add-species-${substratumId}`}
          placeholder={strings.SELECT_SPECIES}
          options={options}
          selectedValue={selectedSpeciesId}
          onChange={onSpeciesChange}
          fullWidth
          autocomplete
          hideClearIcon
        />
      </Box>
      <Box>
        <TextField
          id={`add-quantity-${substratumId}`}
          type='number'
          label=''
          value={quantity}
          onChange={onQuantityChange}
          onBlur={() => setQuantityFocused(false)}
          onKeyDown={submitQuantityOnEnter}
          onFocus={() => setQuantityFocused(true)}
          min={0}
          errorText={quantityFocused && belowMinimum ? localizedStrings.QUANTITY_MUST_BE_GREATER_THAN_ZERO : ''}
          warningText={
            quantityFocused && exceedsGoal && allocated > 0
              ? localizedStrings
                  .formatString(localizedStrings.MORE_THAN_X_PLANTS_LEFT_TO_SCHEDULE, availableForValidation)
                  .toString()
              : ''
          }
          sx={addSpeciesQuantityTextFieldSx}
        />
        {allocated === 0 && exceedsGoal && <NoAllocationWarning />}
      </Box>
      <Typography
        sx={{
          fontSize: '14px',
          marginTop: theme.spacing(1),
        }}
      >
        {selectedSpeciesId === undefined ? '' : availableToSchedule.toLocaleString()}
      </Typography>
      <Typography
        sx={{
          fontSize: '14px',
          marginTop: theme.spacing(1),
        }}
      >
        {selectedSpeciesId === undefined ? '' : targetQuantityRemaining.toLocaleString()}
      </Typography>
      <IconButton aria-label={strings.REMOVE} size='small' onClick={onRemove} sx={{ flexShrink: 0, marginTop: 0 }}>
        <Icon name='iconSubtract' size='medium' fillColor={theme.palette.TwClrIcn} />
      </IconButton>
    </Box>
  );
};

const HeaderCell = ({ label, tooltip }: { label: string; tooltip?: string }): JSX.Element => {
  const theme = useTheme();
  const labelParts = label.split(' ');
  const lastLabelPart = labelParts.pop();
  const leadingLabel = labelParts.join(' ');

  return (
    <Box>
      <Typography
        component='span'
        sx={{
          fontSize: '14px',
          fontWeight: 600,
          lineHeight: '20px',
        }}
      >
        {tooltip && lastLabelPart ? (
          <>
            {leadingLabel ? `${leadingLabel} ` : ''}
            <Box component='span' sx={{ whiteSpace: 'nowrap' }}>
              {lastLabelPart}
              <Tooltip title={tooltip}>
                <Box
                  component='span'
                  sx={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    marginLeft: theme.spacing(0.5),
                    verticalAlign: 'text-bottom',
                  }}
                >
                  <Icon name='info' size='small' fillColor={theme.palette.TwClrIcnSecondary} />
                </Box>
              </Tooltip>
            </Box>
          </>
        ) : (
          label
        )}
      </Typography>
    </Box>
  );
};

type SpeciesRowProps = {
  substratumId: number;
  draft: SpeciesDraft;
  index: number;
  species: Species[];
  allocated: number;
  scheduledOther: number;
  scheduledThisDate: number;
  targetQuantity: number;
  scheduledOtherInSubstratum: number;
  onUpdateSubstratumSpecies: (substratumId: number, updater: (species: SpeciesDraft[]) => SpeciesDraft[]) => void;
};

const SpeciesRow = ({
  substratumId,
  draft,
  index,
  species,
  allocated,
  scheduledOther,
  scheduledThisDate,
  targetQuantity,
  scheduledOtherInSubstratum,
  onUpdateSubstratumSpecies,
}: SpeciesRowProps): JSX.Element => {
  const theme = useTheme();
  const { isMobile } = useDeviceInfo();
  const { strings: localizedStrings } = useLocalization();
  const [editing, setEditing] = useState(false);
  const [quantityFocused, setQuantityFocused] = useState(false);
  const [draftQuantity, setDraftQuantity] = useState<string>(draft.quantity > 0 ? draft.quantity.toString() : '');
  const speciesInfo = useMemo(() => species.find((s) => s.id === draft.speciesId), [species, draft.speciesId]);
  const parsedDraftQuantity = Math.max(0, Number(draftQuantity));
  const quantityToValidate = Number.isNaN(parsedDraftQuantity) ? draft.quantity : parsedDraftQuantity;
  const liveQuantity = editing ? quantityToValidate : draft.quantity;
  const scheduledThisDateWithLive = Math.max(0, scheduledThisDate - draft.quantity + liveQuantity);
  const scheduledThisDateExcludingRow = Math.max(0, scheduledThisDate - draft.quantity);
  const availableToSchedule = getAvailableToSchedule(allocated, scheduledOther + scheduledThisDateWithLive);
  const availableForValidation = getAvailableToSchedule(allocated, scheduledOther + scheduledThisDateExcludingRow);
  const targetQuantityRemaining = getTargetQuantityRemaining(targetQuantity, scheduledOtherInSubstratum + liveQuantity);
  const belowMinimum = draftQuantity.trim() !== '' && quantityToValidate <= 0;
  const exceedsGoal = quantityExceedsAvailableToSchedule(quantityToValidate, availableForValidation);

  const commitQuantity = () => {
    setQuantityFocused(false);
    const parsed = Math.max(0, Number(draftQuantity));
    const next = Number.isNaN(parsed) ? draft.quantity : parsed;
    if (next !== draft.quantity) {
      onUpdateSubstratumSpecies(substratumId, (current) =>
        current.map((s) => (s.speciesId === draft.speciesId ? { ...s, quantity: next } : s))
      );
    }
    setEditing(false);
  };

  const removeRow = () => {
    onUpdateSubstratumSpecies(substratumId, (current) => current.filter((s) => s.speciesId !== draft.speciesId));
  };

  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: getSpeciesTableGridColumns(isMobile),
        alignItems: 'center',
        columnGap: theme.spacing(2),
        padding: theme.spacing(1, 2),
        backgroundColor: index % 2 === 0 ? theme.palette.TwClrBgSecondary : 'transparent',
      }}
    >
      <Box>
        <Typography
          sx={{
            fontSize: '16px',
            fontWeight: 400,
          }}
        >
          {speciesInfo?.scientificName ?? `#${draft.speciesId}`}
        </Typography>
        {speciesInfo?.commonName && (
          <Typography
            color={theme.palette.TwClrTxtSecondary}
            sx={{
              fontSize: '14px',
            }}
          >
            {speciesInfo.commonName}
          </Typography>
        )}
      </Box>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          flexWrap: allocated === 0 ? 'wrap' : undefined,
          gap: theme.spacing(1),
        }}
      >
        {editing ? (
          <TextField
            id={`quantity-${substratumId}-${draft.speciesId}`}
            type='number'
            label=''
            value={draftQuantity}
            onChange={(value) => setDraftQuantity(String(value ?? ''))}
            onBlur={commitQuantity}
            onKeyDown={submitQuantityOnEnter}
            onFocus={() => setQuantityFocused(true)}
            min={0}
            errorText={quantityFocused && belowMinimum ? localizedStrings.QUANTITY_MUST_BE_GREATER_THAN_ZERO : ''}
            warningText={
              quantityFocused && exceedsGoal && allocated > 0
                ? localizedStrings
                    .formatString(localizedStrings.MORE_THAN_X_PLANTS_LEFT_TO_SCHEDULE, availableForValidation)
                    .toString()
                : ''
            }
            autoFocus
            sx={quantityTextFieldSx}
          />
        ) : (
          <>
            <Typography
              sx={{
                fontSize: '16px',
                fontWeight: 400,
              }}
            >
              {draft.quantity > 0 ? draft.quantity.toLocaleString() : ''}
            </Typography>
            <Button
              icon='iconEdit'
              onClick={() => {
                setDraftQuantity(draft.quantity > 0 ? draft.quantity.toString() : '');
                setEditing(true);
              }}
              priority='ghost'
              size='small'
              type='passive'
            />
          </>
        )}
        {allocated === 0 && liveQuantity > 0 && <NoAllocationWarning />}
      </Box>
      <Typography
        sx={{
          fontSize: '14px',
        }}
      >
        {availableToSchedule.toLocaleString()}
      </Typography>
      <Typography
        sx={{
          fontSize: '14px',
        }}
      >
        {targetQuantityRemaining.toLocaleString()}
      </Typography>
      <Button icon='iconTrashCan' onClick={removeRow} priority='ghost' size='small' type='passive' />
    </Box>
  );
};

const NoAllocationWarning = (): JSX.Element => {
  const { strings: localizedStrings } = useLocalization();
  const theme = useTheme();
  const navigate = useNavigate();
  const hasUnsavedChanges = useContext(HasUnsavedPlantingDateChanges);
  const [confirmLeave, setConfirmLeave] = useState(false);

  return (
    <>
      <Box
        sx={{
          display: 'flex',
          gap: theme.spacing(0.5),
          width: '100%',
          alignItems: 'flex-start',
        }}
      >
        <Icon name='warning' size='small' fillColor={theme.palette.TwClrIcnWarning} />
        <Typography
          color={theme.palette.TwClrTxtWarning}
          sx={{
            fontSize: '14px',
          }}
        >
          {localizedStrings.formatString(
            localizedStrings.NO_PLANTS_ALLOCATED_TO_SEASON,
            <Link
              to={APP_PATHS.INVENTORY_PLANNING}
              onClick={(event) => {
                if (
                  hasUnsavedChanges &&
                  event &&
                  'button' in event &&
                  !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
                ) {
                  event.preventDefault();
                  setConfirmLeave(true);
                }
              }}
            >
              {localizedStrings.ALLOCATE_IN_INVENTORY_PLANNING}
            </Link>
          )}
        </Typography>
      </Box>
      {confirmLeave && (
        <UnsavedChangesDialog
          onStay={() => setConfirmLeave(false)}
          onLeave={() => {
            setConfirmLeave(false);
            void navigate(APP_PATHS.INVENTORY_PLANNING);
          }}
        />
      )}
    </>
  );
};

export default PlantingDatesTab;
