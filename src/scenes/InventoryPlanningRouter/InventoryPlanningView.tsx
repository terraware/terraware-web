import { type JSX, useEffect, useMemo, useState } from 'react';

import { Box, Theme, Tooltip, Typography, useTheme } from '@mui/material';
import { Button, Dropdown, DropdownItem, Icon } from '@terraware/web-components';

import Page from 'src/components/Page';
import Card from 'src/components/common/Card';
import PlantingSeasonNotificationBanners from 'src/components/common/PlantingSeasonNotificationBanners';
import TextField from 'src/components/common/Textfield/Textfield';
import { useOrganizationSpecies } from 'src/hooks/useOrganizationSpecies';
import { useLocalization, useOrganization } from 'src/providers';
import {
  useLazyListPlantingSeasonsQuery,
  useUpsertAllocatedSpeciesMutation,
} from 'src/queries/generated/plantingSeasons';
import { useListPlantingSitesQuery } from 'src/queries/generated/plantingSites';
import {
  InventoryPlanningSeasonRow,
  InventoryPlanningSpeciesRow,
  aggregateInventoryPlanningRows,
  inventoryPlanningPlantingSeasonStatuses,
  useListInventoryPlanningSeasonsQuery,
  useListInventoryPlanningSpeciesAvailableQuery,
} from 'src/queries/search/inventoryPlanning';
import strings from 'src/strings';
import { getMediumDate } from 'src/utils/dateFormatter';
import { isManagerOrHigher } from 'src/utils/organization';
import useSnackbar from 'src/utils/useSnackbar';

import InventoryPlanningEventLog from './InventoryPlanningEventLog';

const inventoryPlanningTableGridTemplateColumns = '40px 3fr 0.8fr 1fr 1fr 1.5fr 1.5fr';
const inventoryPlanningTableMinWidth = '1120px';
const allocatedForTargetCellSx = { paddingLeft: 8 };
const allocatedForTargetBarSx = {
  width: '100px',
  maxWidth: 'calc(100% - 48px)',
  flexShrink: 1,
  height: '12px',
  borderRadius: '6px',
};

const InventoryPlanningView = (): JSX.Element => {
  const theme = useTheme();
  const { activeLocale } = useLocalization();
  const { selectedOrganization } = useOrganization();
  const { species } = useOrganizationSpecies();
  const organizationId = selectedOrganization?.id;

  const [plantingSiteId, setPlantingSiteId] = useState<number | undefined>(undefined);
  const [plantingSeasonId, setPlantingSeasonId] = useState<number | undefined>(undefined);
  const [speciesId, setSpeciesId] = useState<number | undefined>(undefined);

  const { data: plantingSitesData } = useListPlantingSitesQuery(
    { organizationId: organizationId ?? 0 },
    { skip: !organizationId }
  );
  const [listPlantingSeasons, { data: plantingSeasonsData }] = useLazyListPlantingSeasonsQuery();

  useEffect(() => {
    if (organizationId) {
      void listPlantingSeasons({ organizationId }, true);
    }
  }, [listPlantingSeasons, organizationId]);

  const { data: seasonsSearchData } = useListInventoryPlanningSeasonsQuery(
    { organizationId: organizationId ?? 0, plantingSiteId, plantingSeasonId, speciesId },
    { skip: !organizationId }
  );
  const { data: availableBySpecies } = useListInventoryPlanningSpeciesAvailableQuery(organizationId ?? 0, {
    skip: !organizationId,
  });

  const rows = useMemo<InventoryPlanningSpeciesRow[]>(() => {
    if (!seasonsSearchData) {
      return [];
    }
    const aggregated = aggregateInventoryPlanningRows(seasonsSearchData, availableBySpecies ?? {});
    return speciesId === undefined ? aggregated : aggregated.filter((row) => row.speciesId === speciesId);
  }, [seasonsSearchData, availableBySpecies, speciesId]);

  const plantingSiteOptions = useMemo<DropdownItem[]>(
    () => [
      { label: strings.ALL_PLANTING_SITES, value: 'all' },
      ...(plantingSitesData?.sites ?? [])
        .toSorted((a, b) => a.name.localeCompare(b.name, activeLocale || undefined))
        .map((s) => ({ label: s.name, value: s.id })),
    ],
    [activeLocale, plantingSitesData]
  );

  const eligiblePlantingSeasons = useMemo(() => {
    const allSeasons = plantingSeasonsData?.seasons ?? [];
    return allSeasons.filter(
      (season) =>
        inventoryPlanningPlantingSeasonStatuses.includes(season.status) &&
        season.speciesTargets.length > 0 &&
        (plantingSiteId === undefined || season.plantingSiteId === plantingSiteId)
    );
  }, [plantingSeasonsData, plantingSiteId]);

  const plantingSeasonOptions = useMemo<DropdownItem[]>(() => {
    return [
      { label: strings.ALL_PLANTING_SEASONS, value: 'all' },
      ...eligiblePlantingSeasons
        .toSorted((a, b) => a.name.localeCompare(b.name, activeLocale || undefined))
        .map((s) => ({ label: s.name, value: s.id })),
    ];
  }, [activeLocale, eligiblePlantingSeasons]);

  useEffect(() => {
    if (plantingSeasonId !== undefined && !eligiblePlantingSeasons.some((season) => season.id === plantingSeasonId)) {
      setPlantingSeasonId(undefined);
    }
  }, [eligiblePlantingSeasons, plantingSeasonId]);

  const selectedPlantingSeasonSpeciesIds = useMemo<Set<number> | undefined>(() => {
    if (plantingSeasonId === undefined) {
      return undefined;
    }
    const selectedPlantingSeason = plantingSeasonsData?.seasons?.find((s) => s.id === plantingSeasonId);
    return new Set(selectedPlantingSeason?.speciesTargets.map((target) => target.speciesId) ?? []);
  }, [plantingSeasonId, plantingSeasonsData]);

  const speciesOptions = useMemo<DropdownItem[]>(() => {
    const filteredSpecies = selectedPlantingSeasonSpeciesIds
      ? species.filter((s) => selectedPlantingSeasonSpeciesIds.has(s.id))
      : species;
    return [
      { label: strings.ALL_SPECIES, value: 'all' },
      ...filteredSpecies
        .toSorted((a, b) => a.scientificName.localeCompare(b.scientificName, activeLocale || undefined))
        .map((s) => ({ label: s.scientificName, value: s.id })),
    ];
  }, [activeLocale, selectedPlantingSeasonSpeciesIds, species]);

  useEffect(() => {
    if (
      speciesId !== undefined &&
      selectedPlantingSeasonSpeciesIds &&
      !selectedPlantingSeasonSpeciesIds.has(speciesId)
    ) {
      setSpeciesId(undefined);
    }
  }, [selectedPlantingSeasonSpeciesIds, speciesId]);

  return (
    <Page
      title={strings.INVENTORY_PLANNING}
      description={strings.INVENTORY_PLANNING_DESCRIPTION}
      titleContainerStyle={{ paddingX: 3 }}
      titleStyle={{ paddingLeft: 0 }}
      descriptionStyle={{ paddingLeft: 0 }}
    >
      <Box sx={{ width: '100%' }}>
        <PlantingSeasonNotificationBanners
          organizationId={organizationId}
          notificationPage='InventoryPlanning'
          marginTop={theme.spacing(2)}
        />

        <Card style={{ marginTop: theme.spacing(3) }} radius={theme.spacing(1)}>
          <Box
            sx={{
              display: 'flex',
              gap: theme.spacing(2),
              flexWrap: 'wrap',
              marginBottom: theme.spacing(2),
            }}
          >
            <Box
              sx={{
                minWidth: '240px',
              }}
            >
              <Dropdown
                id='filter-planting-site'
                label=''
                options={plantingSiteOptions}
                selectedValue={plantingSiteId ?? 'all'}
                onChange={(value) => setPlantingSiteId(value === 'all' ? undefined : Number(value))}
                fullWidth
              />
            </Box>
            <Box
              sx={{
                minWidth: '240px',
              }}
            >
              <Dropdown
                id='filter-planting-season'
                label=''
                options={plantingSeasonOptions}
                selectedValue={plantingSeasonId ?? 'all'}
                onChange={(value) => setPlantingSeasonId(value === 'all' ? undefined : Number(value))}
                fullWidth
              />
            </Box>
            <Box
              sx={{
                minWidth: '240px',
              }}
            >
              <Dropdown
                id='filter-species'
                label=''
                options={speciesOptions}
                selectedValue={speciesId ?? 'all'}
                onChange={(value) => setSpeciesId(value === 'all' ? undefined : Number(value))}
                fullWidth
              />
            </Box>
          </Box>

          <SpeciesTable rows={rows} activeLocale={activeLocale} />
        </Card>
        <InventoryPlanningEventLog
          organizationId={organizationId}
          plantingSiteId={plantingSiteId}
          plantingSites={plantingSitesData?.sites}
          plantingSeasonId={plantingSeasonId}
          plantingSeasons={plantingSeasonsData?.seasons}
          speciesId={speciesId}
        />
      </Box>
    </Page>
  );
};

type SpeciesTableProps = {
  rows: InventoryPlanningSpeciesRow[];
  activeLocale: string | null;
};

const SpeciesTable = ({ rows, activeLocale }: SpeciesTableProps): JSX.Element => {
  const { strings: localizedStrings } = useLocalization();
  const theme = useTheme();
  const [expandedSpeciesIds, setExpandedSpeciesIds] = useState<Set<number>>(new Set());

  const toggle = (speciesId: number) => {
    setExpandedSpeciesIds((prev) => {
      const next = new Set(prev);
      if (next.has(speciesId)) {
        next.delete(speciesId);
      } else {
        next.add(speciesId);
      }
      return next;
    });
  };

  return (
    <Box sx={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
      <Box
        sx={{
          minWidth: inventoryPlanningTableMinWidth,
        }}
      >
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: inventoryPlanningTableGridTemplateColumns,
            gap: theme.spacing(1),
            padding: theme.spacing(1, 2),
            borderBottom: `2px solid ${theme.palette.TwClrBrdrSecondary}`,
          }}
        >
          <Box />
          <HeaderCell label={localizedStrings.SPECIES} />
          <HeaderCell
            label={localizedStrings.AVAILABLE_TITLE}
            tooltip={localizedStrings.INVENTORY_PLANNING_AVAILABLE_TOOLTIP}
            alignEnd
          />
          <HeaderCell
            label={localizedStrings.TARGET}
            tooltip={localizedStrings.INVENTORY_PLANNING_TARGET_TOOLTIP}
            alignEnd
          />
          <HeaderCell
            label={localizedStrings.ALLOCATED}
            tooltip={localizedStrings.PLANTS_OF_THIS_SPECIES_ALLOCATED_TO_THIS_PLANTING_SEASON}
            alignEnd
          />
          <HeaderCell
            label={localizedStrings.AVAILABLE_TO_SCHEDULE}
            tooltip={localizedStrings.ALLOCATED_PLANTS_NOT_YET_SCHEDULED_FOR_PLANTING_DATES}
            alignEnd
          />
          <Box sx={allocatedForTargetCellSx}>
            <HeaderCell
              label={localizedStrings.ALLOCATED_FOR_TARGET}
              tooltip={localizedStrings.ALLOCATED_FOR_TARGET_TOOLTIP}
              alignEnd
            />
          </Box>
        </Box>
        {rows.length === 0 && (
          <Box
            sx={{
              padding: theme.spacing(4, 2),
              textAlign: 'center',
            }}
          >
            <Typography
              color={theme.palette.TwClrTxtSecondary}
              sx={{
                fontSize: '14px',
              }}
            >
              {localizedStrings.NO_PLANTING_SEASONS_WITH_SPECIES_TARGETS}
            </Typography>
          </Box>
        )}
        {rows.map((row, index) => (
          <SpeciesRow
            key={row.speciesId}
            row={row}
            index={index}
            expanded={expandedSpeciesIds.has(row.speciesId)}
            onToggle={() => toggle(row.speciesId)}
            activeLocale={activeLocale}
          />
        ))}
      </Box>
    </Box>
  );
};

const HeaderCell = ({
  label,
  tooltip,
  alignEnd,
}: {
  label: string;
  tooltip?: string;
  alignEnd?: boolean;
}): JSX.Element => {
  const theme = useTheme();
  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: theme.spacing(0.5),
        justifyContent: alignEnd ? 'flex-end' : 'flex-start',
      }}
    >
      <Typography
        color={theme.palette.TwClrTxt}
        sx={{
          fontSize: '14px',
          fontWeight: 600,
        }}
      >
        {label}
      </Typography>
      {tooltip && (
        <Tooltip title={tooltip}>
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
            }}
          >
            <Icon name='info' size='small' fillColor={theme.palette.TwClrIcnSecondary} />
          </Box>
        </Tooltip>
      )}
    </Box>
  );
};

type SpeciesRowProps = {
  row: InventoryPlanningSpeciesRow;
  index: number;
  expanded: boolean;
  onToggle: () => void;
  activeLocale: string | null;
};

const getAllocationPercent = (target: number, allocated: number): number =>
  target > 0 ? (allocated / target) * 100 : 0;

const getAllocationColor = (target: number, allocated: number, theme: Theme): string | undefined => {
  const palette = theme.palette;
  if (target <= 0 || allocated <= 0) {
    return palette.TwClrTxt;
  }
  const percent = getAllocationPercent(target, allocated);
  if (percent >= 76) {
    return palette.TwClrTxtSuccess;
  }
  if (percent >= 25) {
    return palette.TwClrTxtWarning;
  }
  return palette.TwClrTxtDanger;
};

const getAllocationProgressBarColor = (target: number, allocated: number, theme: Theme): string | undefined => {
  const palette = theme.palette;
  if (target <= 0 || allocated <= 0) {
    return palette.TwClrBgTertiary;
  }
  const percent = getAllocationPercent(target, allocated);
  if (percent >= 76) {
    return '#0C8A20';
  }
  if (percent >= 25) {
    return '#FFAB00';
  }
  return '#CC3931';
};

const SpeciesRow = ({ row, index, expanded, onToggle, activeLocale }: SpeciesRowProps): JSX.Element => {
  const theme = useTheme();

  const availableColor =
    row.target > 0 && row.available < row.target ? theme.palette.TwClrTxtDanger : theme.palette.TwClrTxtSuccess;
  const percent = Math.round(getAllocationPercent(row.target, row.allocated));
  const displayedPercent = Math.min(100, percent);
  const barColor = getAllocationProgressBarColor(row.target, row.allocated, theme);

  return (
    <>
      <Box
        onClick={onToggle}
        sx={{
          display: 'grid',
          gridTemplateColumns: inventoryPlanningTableGridTemplateColumns,
          gap: theme.spacing(1),
          alignItems: 'center',
          padding: theme.spacing(0.5, 2),
          backgroundColor: index % 2 === 0 ? theme.palette.TwClrBgSecondary : 'transparent',
          cursor: 'pointer',
          '&:hover': { backgroundColor: theme.palette.TwClrBgHover },
        }}
      >
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
          }}
        >
          <Icon name={expanded ? 'caretDown' : 'caretRight'} size='small' fillColor={theme.palette.TwClrIcn} />
        </Box>
        <Box>
          <Typography
            color={theme.palette.TwClrBaseBlack}
            sx={{
              fontSize: '16px',
              fontWeight: 500,
            }}
          >
            {row.scientificName}
          </Typography>
          {row.commonName && (
            <Typography
              color={theme.palette.TwClrTxtSecondary}
              sx={{
                fontSize: '14px',
              }}
            >
              {row.commonName}
            </Typography>
          )}
        </Box>
        <Typography
          color={availableColor}
          sx={{
            fontSize: '16px',
            textAlign: 'right',
            fontWeight: 600,
          }}
        >
          {row.available.toLocaleString(activeLocale || undefined)}
        </Typography>
        <Typography
          sx={{
            fontSize: '16px',
            textAlign: 'right',
          }}
        >
          {row.target.toLocaleString(activeLocale || undefined)}
        </Typography>
        <Typography
          sx={{
            fontSize: '16px',
            textAlign: 'right',
          }}
        >
          {row.allocated > 0 ? row.allocated.toLocaleString(activeLocale || undefined) : '-'}
        </Typography>
        <Typography
          sx={{
            fontSize: '16px',
            textAlign: 'right',
          }}
        >
          {row.availableToSchedule.toLocaleString(activeLocale || undefined)}
        </Typography>
        <Box
          sx={[
            {
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'flex-end',
              gap: theme.spacing(1),
            },
            ...(Array.isArray(allocatedForTargetCellSx) ? allocatedForTargetCellSx : [allocatedForTargetCellSx]),
          ]}
        >
          <Box
            sx={{
              ...allocatedForTargetBarSx,
              backgroundColor: theme.palette.TwClrBgTertiary,
              overflow: 'hidden',
            }}
          >
            <Box
              sx={{
                width: `${displayedPercent}%`,
                height: '100%',
                backgroundColor: barColor,
              }}
            />
          </Box>
          <Typography
            sx={{
              fontSize: '14px',
              minWidth: '40px',
              textAlign: 'right',
            }}
          >
            {`${displayedPercent}%`}
          </Typography>
        </Box>
      </Box>
      {expanded &&
        row.seasons.map((season, seasonIndex) => (
          <SeasonDetailRow
            key={season.plantingSeasonId}
            speciesId={row.speciesId}
            season={season}
            available={row.available}
            backgroundColor={index % 2 === 0 ? (theme.palette.TwClrBgSecondary ?? 'transparent') : 'transparent'}
            activeLocale={activeLocale}
            isFirst={seasonIndex === 0}
          />
        ))}
    </>
  );
};

type SeasonDetailRowProps = {
  speciesId: number;
  season: InventoryPlanningSeasonRow;
  available: number;
  backgroundColor: string;
  activeLocale: string | null;
  isFirst: boolean;
};

const SeasonDetailRow = ({
  speciesId,
  season,
  available,
  backgroundColor,
  activeLocale,
  isFirst,
}: SeasonDetailRowProps): JSX.Element => {
  const { strings: localizedStrings } = useLocalization();
  const { selectedOrganization } = useOrganization();
  const theme = useTheme();
  const snackbar = useSnackbar();
  const [editing, setEditing] = useState(false);
  const [draftValue, setDraftValue] = useState<string>(season.allocated.toString());
  const [upsertAllocatedSpecies, { isLoading: isSaving }] = useUpsertAllocatedSpeciesMutation();

  const allocatedColor = getAllocationColor(season.target, season.allocated, theme);
  const parsedDraft = Number(draftValue);
  const draftIsValid = !Number.isNaN(parsedDraft) && parsedDraft >= 0;
  const exceedsAvailable = draftIsValid && parsedDraft > available;

  const onSave = async (dismissExceedsAvailableWarning = false) => {
    // Saving on Enter disables the input, which can also trigger a blur.
    if (isSaving) {
      if (dismissExceedsAvailableWarning) {
        setEditing(false);
      }
      return;
    }
    if (!draftIsValid) {
      setDraftValue(season.allocated.toString());
      setEditing(false);
      return;
    }
    if (parsedDraft !== season.allocated) {
      try {
        await upsertAllocatedSpecies({
          plantingSeasonId: season.plantingSeasonId,
          upsertPlantingSeasonAllocatedSpeciesRequestPayload: { speciesId, quantity: parsedDraft },
        }).unwrap();
      } catch (e) {
        snackbar.toastError();
        setDraftValue(season.allocated.toString());
        setEditing(false);
        return;
      }
    }
    if (!exceedsAvailable || dismissExceedsAvailableWarning) {
      setEditing(false);
    }
  };

  return (
    <Box
      onClick={(e) => e.stopPropagation()}
      sx={{
        display: 'grid',
        gridTemplateColumns: inventoryPlanningTableGridTemplateColumns,
        gap: theme.spacing(1),
        alignItems: 'center',
        paddingTop: theme.spacing(isFirst ? 0.5 : 1),
        paddingBottom: theme.spacing(1),
        paddingX: theme.spacing(2),
        backgroundColor,
      }}
    >
      <Box />
      <Box
        sx={{
          paddingLeft: theme.spacing(4),
        }}
      >
        <Typography
          sx={{
            fontSize: '16px',
            fontWeight: 400,
          }}
        >
          {season.plantingSeasonName}
        </Typography>
        <Typography
          color={theme.palette.TwClrTxt}
          sx={{
            fontSize: '14px',
          }}
        >
          {`${season.plantingSiteName}  -  ${getMediumDate(season.startDate, activeLocale)} - ${getMediumDate(
            season.endDate,
            activeLocale
          )}`}
        </Typography>
      </Box>
      <Box />
      <Typography
        sx={{
          fontSize: '16px',
          textAlign: 'right',
        }}
      >
        {season.target.toLocaleString(activeLocale || undefined)}
      </Typography>
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'flex-end',
          alignItems: 'center',
          gap: theme.spacing(1),
        }}
      >
        {editing || isSaving ? (
          <Box
            sx={{
              width: '100px',
            }}
          >
            <TextField
              id={`alloc-${season.plantingSeasonId}-${speciesId}`}
              type='number'
              label=''
              value={draftValue}
              onChange={(value) => setDraftValue(String(value ?? ''))}
              onKeyDown={(key) => {
                if (key === 'Enter') {
                  void onSave();
                }
              }}
              onBlur={() => void onSave(true)}
              min={0}
              autoFocus
              disabled={isSaving}
              warningText={
                exceedsAvailable
                  ? localizedStrings
                      .formatString(localizedStrings.MORE_THAN_X_PLANTS_IN_NURSERIES, available)
                      .toString()
                  : ''
              }
            />
          </Box>
        ) : (
          <>
            <Typography
              color={allocatedColor}
              sx={{
                fontSize: '16px',
                fontWeight: 600,
              }}
            >
              {season.allocated.toLocaleString(activeLocale || undefined)}
            </Typography>
            {season.status !== 'Closed' && isManagerOrHigher(selectedOrganization) && (
              <Button
                icon='iconEdit'
                onClick={() => {
                  setDraftValue(season.allocated.toString());
                  setEditing(true);
                }}
                priority='ghost'
                size='small'
                type='passive'
              />
            )}
          </>
        )}
      </Box>
      <Typography
        sx={{
          fontSize: '16px',
          textAlign: 'right',
        }}
      >
        {season.availableToSchedule.toLocaleString(activeLocale || undefined)}
      </Typography>
      <Box />
    </Box>
  );
};

export default InventoryPlanningView;
