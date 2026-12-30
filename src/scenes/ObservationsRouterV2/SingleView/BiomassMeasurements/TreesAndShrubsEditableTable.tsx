import React, { type JSX, useCallback, useMemo, useRef, useState } from 'react';

import { Box, IconButton, MenuItem, TextField, useTheme } from '@mui/material';
import {
  Button,
  DialogBox,
  EditableTableCellContext,
  EditableTableColumn,
  EditableTableDraftCellContext,
  EditableTableEditContext,
  Icon,
} from '@terraware/web-components';

import EditableTable from 'src/components/common/EditableTable';
import { useOrganizationSpecies } from 'src/hooks/useOrganizationSpecies';
import { useLocalization } from 'src/providers';
import {
  BiomassSpeciesUpdateOperationPayload,
  CreateRecordedTreeOperationPayload,
  DeleteRecordedTreeOperationPayload,
  RecordedTreeUpdateOperationPayload,
  UpdateObservationRequestPayload,
  useUpdateCompletedObservationPlotMutation,
} from 'src/queries/generated/observations';
import BiomassEditConfirmationModal from 'src/scenes/ObservationsRouterV2/SingleView/BiomassMeasurements/BiomassEditConfirmationModal';
import TreeNoteModal from 'src/scenes/ObservationsRouterV2/SingleView/BiomassMeasurements/TreeNoteModal';
import SpeciesSearchSelect from 'src/scenes/ObservationsRouterV2/SingleView/SpeciesSearchSelect';
import { ExistingTreePayload } from 'src/types/Observations';
import { Species } from 'src/types/Species';
import { isMonitoringPlotObserved } from 'src/utils/observation';

import useBiomassPlot from './useBiomassPlot';

type TreeRow = ExistingTreePayload & {
  speciesName?: string;
};

type PlantOrigin = NonNullable<TreeRow['plantOrigin']>;
type OriginEdit = { pending?: { value: PlantOrigin }; persisted?: PlantOrigin };

type TreeEditContext = EditableTableEditContext<TreeRow>;
type DraftCellContext = EditableTableDraftCellContext<TreeRow>;
type TreeColumn = EditableTableColumn<TreeRow> & { renderDraftCell?: (context: DraftCellContext) => React.ReactNode };

const REMOVE_BUTTON_CLASS = 'recordedTreeRemove';

const DRAFT_ROW_ID = 'mrt-row-create';

type DraftGrowthForm = 'Tree' | 'Shrub';

type DraftMeasurementField =
  'diameterAtBreastHeight' | 'height' | 'pointOfMeasurement' | 'shrubDiameter' | 'treeCrownDiameter';

type DraftTree = {
  id: number;
  diameterAtBreastHeight?: string;
  height?: string;
  isDead?: string;
  isInvasive?: string;
  isThreatened?: string;
  plantOrigin?: ExistingTreePayload['plantOrigin'];
  pointOfMeasurement?: string;
  shrubDiameter?: string;
  species?: Species;
  treeCrownDiameter?: string;
  treeGrowthForm?: DraftGrowthForm;
};

type DraftFlagField = 'isDead' | 'isInvasive' | 'isThreatened';

const SPECIES_SCOPED_FIELDS = ['speciesId', 'speciesName', 'isInvasive', 'isThreatened'] as const;

type RecordedSpecies = { scientificName?: string; speciesId?: number; speciesName?: string };

const WHOLE_NUMBER_FIELDS: DraftMeasurementField[] = ['shrubDiameter', 'treeCrownDiameter'];

const isMeasurement = (value: string | undefined, field: DraftMeasurementField): boolean => {
  if (value === undefined || value.trim() === '' || !(Number(value) >= 0)) {
    return false;
  }
  return !WHOLE_NUMBER_FIELDS.includes(field) || Number.isInteger(Number(value));
};

const speciesStateOf = (edits: Partial<TreeRow> = {}): Partial<TreeRow> =>
  Object.fromEntries(SPECIES_SCOPED_FIELDS.filter((field) => edits[field] !== undefined).map((f) => [f, edits[f]]));

/** Stems of a multi-stem tree are numbered within the tree, as in 5_2. */
const getTreeLabel = (row: TreeRow): string =>
  row.treeGrowthForm === 'Stem' ? `${row.treeNumber}_${row.stemNumber}` : String(row.treeNumber);

export default function TreesAndShrubsEditableTable(): JSX.Element {
  const theme = useTheme();
  const { findSpeciesById } = useOrganizationSpecies();
  const { strings } = useLocalization();
  const [pendingMeasurement, setPendingMeasurement] = useState<{
    keep: () => void;
    label: string;
    value: string;
  }>();

  const measurementRanges = useMemo<Record<string, { max: number; label: string }>>(
    () => ({
      diameterAtBreastHeight: { max: 100, label: strings.DBH_CM },
      pointOfMeasurement: { max: 2, label: strings.POM_M },
      height: { max: 45, label: strings.HEIGHT_M },
      boleHeight: { max: 45, label: strings.BOLE_HEIGHT_M },
      treeCrownDiameter: { max: 1500, label: strings.CROWN_DIAMETER_CM },
      shrubDiameter: { max: 300, label: strings.CROWN_DIAMETER_CM },
    }),
    [strings]
  );

  const { biomassMeasurement, monitoringPlot, observationId, results } = useBiomassPlot();
  const isObserved = isMonitoringPlotObserved(monitoringPlot);
  const forestType = biomassMeasurement?.forestType;

  const [update] = useUpdateCompletedObservationPlotMutation();
  const [optimisticValues, setOptimisticValues] = useState<Record<number, Partial<TreeRow>>>({});
  const [originEdits, setOriginEdits] = useState<Partial<Record<number, OriginEdit>>>({});
  const [pendingRemoval, setPendingRemoval] = useState<TreeRow>();
  const [removedTreeIds, setRemovedTreeIds] = useState<number[]>([]);
  const [pendingSpeciesChange, setPendingSpeciesChange] = useState<{ row: TreeRow; species: Species }>();
  const [draft, setDraft] = useState<DraftTree>();
  const [savingDraftIds, setSavingDraftIds] = useState<number[]>([]);
  const draftIdRef = useRef(0);

  const updateDraft = useCallback(
    (changes: Partial<DraftTree>) => setDraft((previous) => (previous ? { ...previous, ...changes } : previous)),
    []
  );

  const dismissMeasurementWarning = useCallback(() => {
    setPendingMeasurement(undefined);
    // Refresh table data to discard the cell value cached by the table on blur.
    setOptimisticValues((prev) => ({ ...prev }));
  }, []);

  const pendingUpdates = useRef<Promise<unknown>>(Promise.resolve());

  const updateObservation = useCallback(
    (updatePayload: UpdateObservationRequestPayload): Promise<boolean> => {
      if (!monitoringPlot) {
        return Promise.resolve(false);
      }
      const payload = {
        observationId,
        plotId: monitoringPlot.monitoringPlotId,
        updateObservationRequestPayload: updatePayload,
      };
      // A failed request must not strand everything queued behind it.
      const queued = pendingUpdates.current
        .catch(() => undefined)
        .then(async () => !('error' in (await update(payload))));
      pendingUpdates.current = queued;
      return queued;
    },
    [monitoringPlot, observationId, update]
  );

  const commitRecordedTree = useCallback(
    async (fieldId: string, row: TreeRow, value: any, optimisticValue: any = value) => {
      if (value !== undefined) {
        setOptimisticValues((prev) => ({
          ...prev,
          [row.id]: { ...prev[row.id], [fieldId]: optimisticValue },
        }));
        const payload: RecordedTreeUpdateOperationPayload = {
          type: 'RecordedTree',
          recordedTreeId: row.id,
          [fieldId]: value,
        };
        const saved = await updateObservation({ updates: [payload] });
        if (!saved) {
          setOptimisticValues((prev) =>
            prev[row.id]?.[fieldId as keyof TreeRow] !== optimisticValue
              ? prev
              : {
                  ...prev,
                  [row.id]: { ...prev[row.id], [fieldId]: row[fieldId as keyof TreeRow] },
                }
          );
        }
        return saved;
      }
    },
    [updateObservation]
  );

  const saveRecordedTree = useCallback(
    async (fieldId: string, row: TreeRow, value: any, optimisticValue: any = value) => {
      const range = measurementRanges[fieldId];
      if (range && Number(value) > range.max) {
        setPendingMeasurement({
          keep: () => {
            void commitRecordedTree(fieldId, row, value, optimisticValue);
          },
          label: range.label,
          value: String(value),
        });
        return;
      }
      if ((await commitRecordedTree(fieldId, row, value, optimisticValue)) === false) {
        throw new Error('Unable to save recorded tree');
      }
    },
    [commitRecordedTree, measurementRanges]
  );

  const saveBiomassSpecies = useCallback(
    async (fieldId: string, row: TreeRow, value: string) => {
      const boolValue = value === 'true';
      setOptimisticValues((prev) => ({
        ...prev,
        [row.id]: { ...prev[row.id], [fieldId]: boolValue },
      }));
      const payload: BiomassSpeciesUpdateOperationPayload = {
        type: 'BiomassSpecies',
        speciesId: row.speciesId,
        scientificName: row.speciesId === undefined ? row.speciesName : undefined,
        [fieldId]: boolValue,
      };
      if (!(await updateObservation({ updates: [payload] }))) {
        setOptimisticValues((prev) =>
          prev[row.id]?.[fieldId as keyof TreeRow] !== boolValue
            ? prev
            : {
                ...prev,
                [row.id]: { ...prev[row.id], [fieldId]: row[fieldId as keyof TreeRow] },
              }
        );
        throw new Error('Unable to save biomass species');
      }
    },
    [updateObservation]
  );

  const growthFormLabel = useCallback(
    (row: TreeRow) => (row.treeGrowthForm === 'Shrub' ? strings.SHRUB : strings.TREE),
    [strings.SHRUB, strings.TREE]
  );

  const treeDetails = useCallback(
    (row: TreeRow, { includeSpeciesFlags = true } = {}) =>
      [
        `${strings.GROWTH_FORM} ${growthFormLabel(row)}`,
        ...(row.treeGrowthForm === 'Shrub'
          ? [`${strings.CROWN_DIAMETER_CM} ${row.shrubDiameter ?? ''}`]
          : [
              `${strings.DBH_CM} ${row.diameterAtBreastHeight ?? ''}`,
              `${strings.POM_M} ${row.pointOfMeasurement ?? ''}`,
              `${strings.HEIGHT_M} ${row.height ?? ''}`,
            ]),
        ...(includeSpeciesFlags
          ? [
              `${strings.INVASIVE} ${row.isInvasive ? strings.YES : strings.NO}`,
              `${strings.THREATENED} ${row.isThreatened ? strings.YES : strings.NO}`,
            ]
          : []),
        `${strings.DEAD} ${row.isDead ? strings.YES : strings.NO}`,
      ].join(strings.LIST_SEPARATOR),
    [growthFormLabel, strings]
  );

  const confirmRemoval = useCallback(async () => {
    if (!pendingRemoval) {
      return;
    }
    const { id } = pendingRemoval;
    setPendingRemoval(undefined);
    setRemovedTreeIds((previous) => [...previous, id]);
    const payload: DeleteRecordedTreeOperationPayload = { type: 'DeleteRecordedTree', recordedTreeId: id };
    if (!(await updateObservation({ updates: [payload] }))) {
      setRemovedTreeIds((previous) => previous.filter((removed) => removed !== id));
    }
  }, [pendingRemoval, updateObservation]);

  const isCrownDiameterEditable = useCallback(
    (growthForm?: DraftGrowthForm) => growthForm === 'Shrub' || (growthForm === 'Tree' && forestType === 'Mangrove'),
    [forestType]
  );

  const draftFields = useMemo((): { optional: DraftMeasurementField[]; required: DraftMeasurementField[] } => {
    if (draft?.treeGrowthForm === 'Shrub') {
      return { optional: [], required: ['shrubDiameter'] };
    }
    if (draft?.treeGrowthForm === 'Tree') {
      return {
        optional: isCrownDiameterEditable('Tree') ? ['treeCrownDiameter'] : [],
        required: ['diameterAtBreastHeight', 'pointOfMeasurement', 'height'],
      };
    }
    return { optional: [], required: [] };
  }, [draft?.treeGrowthForm, isCrownDiameterEditable]);

  const isDraftValid = useMemo(() => {
    if (!draft?.species || !draft.treeGrowthForm) {
      return false;
    }
    const given = (field: DraftMeasurementField) => draft[field] !== undefined && draft[field].trim() !== '';
    return (
      draftFields.required.every((field) => isMeasurement(draft[field], field)) &&
      draftFields.optional.every((field) => !given(field) || isMeasurement(draft[field], field))
    );
  }, [draft, draftFields]);

  const startAdding = useCallback(() => {
    draftIdRef.current += 1;
    setDraft({ id: draftIdRef.current, plantOrigin: results?.type === 'Baseline Survey' ? 'PreExisting' : 'Planted' });
  }, [results?.type]);

  const cancelAdding = useCallback(() => {
    draftIdRef.current += 1;
    setDraft(undefined);
  }, []);

  const submitAdding = useCallback(() => {
    const species = draft?.species;
    if (!species || !draft?.treeGrowthForm || !isDraftValid || savingDraftIds.includes(draft.id)) {
      return;
    }
    const isShrub = draft.treeGrowthForm === 'Shrub';
    const payload: CreateRecordedTreeOperationPayload = {
      type: 'CreateRecordedTree',
      speciesId: species.id,
      treeGrowthForm: draft.treeGrowthForm,
      isDead: draft.isDead === 'true',
      plantOrigin: draft.plantOrigin,
      ...(isShrub
        ? { shrubDiameter: Number(draft.shrubDiameter) }
        : {
            diameterAtBreastHeight: Number(draft.diameterAtBreastHeight),
            height: Number(draft.height),
            pointOfMeasurement: Number(draft.pointOfMeasurement),
          }),
      ...(isCrownDiameterEditable(draft.treeGrowthForm) && !isShrub && draft.treeCrownDiameter
        ? { treeCrownDiameter: Number(draft.treeCrownDiameter) }
        : {}),
    };
    const speciesFlags = {
      ...(draft.isInvasive === undefined ? {} : { isInvasive: draft.isInvasive === 'true' }),
      ...(draft.isThreatened === undefined ? {} : { isThreatened: draft.isThreatened === 'true' }),
    };
    const updates: UpdateObservationRequestPayload['updates'] = [
      payload,
      ...(Object.keys(speciesFlags).length === 0
        ? []
        : [
            {
              type: 'BiomassSpecies',
              speciesId: species.id,
              ...speciesFlags,
            } as BiomassSpeciesUpdateOperationPayload,
          ]),
    ];
    const draftId = draft.id;
    const send = async () => {
      setSavingDraftIds((previous) => [...previous, draftId]);
      const saved = await updateObservation({ updates });
      setSavingDraftIds((previous) => previous.filter((id) => id !== draftId));
      if (saved && draftIdRef.current === draftId) {
        setDraft(undefined);
      }
    };

    const outlier = [...draftFields.required, ...draftFields.optional]
      .filter((field) => draft[field] !== undefined && draft[field] !== '')
      .find((field) => Number(draft[field]) > measurementRanges[field].max);
    if (outlier) {
      setPendingMeasurement({
        keep: () => void send(),
        label: measurementRanges[outlier].label,
        value: String(draft[outlier]),
      });
      return;
    }
    void send();
  }, [draft, draftFields, isCrownDiameterEditable, isDraftValid, measurementRanges, savingDraftIds, updateObservation]);

  /** A change applies to the whole tree, so every stem of it is restated and re-rendered. */
  const stemsOfTree = useCallback(
    (row: TreeRow) =>
      (biomassMeasurement?.trees ?? []).filter(
        (tree) => tree.treeGrowthForm !== 'Shrub' && tree.treeNumber === row.treeNumber
      ),
    [biomassMeasurement?.trees]
  );

  const savePlantOrigin = useCallback(
    async (row: TreeRow, value: PlantOrigin) => {
      const changed = row.treeGrowthForm === 'Shrub' ? [row] : stemsOfTree(row);
      const pending = { value };
      setOriginEdits((previous) =>
        changed.reduce((next, tree) => ({ ...next, [tree.id]: { ...next[tree.id], pending } }), previous)
      );
      let saved = false;
      try {
        saved = await updateObservation({
          updates: [{ type: 'RecordedTree', recordedTreeId: row.id, plantOrigin: value }],
        });
      } finally {
        setOriginEdits((previous) =>
          changed.reduce((next, tree) => {
            const edit = next[tree.id];
            return {
              ...next,
              [tree.id]: {
                pending: edit?.pending === pending ? undefined : edit?.pending,
                persisted: saved ? value : edit?.persisted,
              },
            };
          }, previous)
        );
      }
      if (!saved) {
        throw new Error('Unable to save plant origin');
      }
    },
    [stemsOfTree, updateObservation]
  );

  const confirmSpeciesChange = useCallback(async () => {
    if (!pendingSpeciesChange) {
      return;
    }
    const { row, species } = pendingSpeciesChange;
    setPendingSpeciesChange(undefined);
    const changed = row.treeGrowthForm === 'Shrub' ? [row] : stemsOfTree(row);
    const speciesBefore = new Map(changed.map((tree) => [tree.id, speciesStateOf(optimisticValues[tree.id])]));
    setOptimisticValues((previous) =>
      changed.reduce(
        (next, tree) => ({
          ...next,
          [tree.id]: { ...next[tree.id], speciesId: species.id, speciesName: species.scientificName },
        }),
        previous
      )
    );
    const payload: RecordedTreeUpdateOperationPayload = {
      type: 'RecordedTree',
      recordedTreeId: row.id,
      speciesId: species.id,
    };
    if (!(await updateObservation({ updates: [payload] }))) {
      setOptimisticValues((previous) =>
        changed.reduce((next, tree) => {
          if (next[tree.id]?.speciesId !== species.id) {
            return next;
          }
          const keptEdits = { ...next[tree.id] };
          SPECIES_SCOPED_FIELDS.forEach((field) => delete keptEdits[field]);
          return { ...next, [tree.id]: { ...keptEdits, ...speciesBefore.get(tree.id) } };
        }, previous)
      );
    }
  }, [optimisticValues, pendingSpeciesChange, stemsOfTree, updateObservation]);

  const updateDraftSpecies = useCallback(
    (species: Species | undefined) =>
      setDraft((previous) => {
        if (!previous) {
          return previous;
        }
        return previous.species?.id === species?.id
          ? { ...previous, species }
          : { ...previous, species, isInvasive: undefined, isThreatened: undefined };
      }),
    []
  );

  const renderDraftSpecies = useCallback(
    () => (
      <SpeciesSearchSelect id='addTreeSpecies' onChange={updateDraftSpecies} placeholder={strings.SEARCH_SPECIES} />
    ),
    [strings, updateDraftSpecies]
  );

  const SpeciesCellEditor = useCallback(
    ({ row, cancel, isCreating }: TreeEditContext) =>
      isCreating ? (
        renderDraftSpecies()
      ) : (
        <SpeciesSearchSelect
          id={`changeTreeSpecies-${row.original.id}`}
          onChange={(species) => {
            // Typing a search term is not yet a change; only a picked species asks to confirm one.
            if (species) {
              setPendingSpeciesChange({ row: row.original, species });
              cancel();
            }
          }}
          placeholder={row.original.speciesName ?? strings.SEARCH_SPECIES}
        />
      ),
    [renderDraftSpecies, strings]
  );

  const recordedSpeciesFlag = useCallback(
    (fieldId: 'isInvasive' | 'isThreatened', species?: Species) => {
      if (!species) {
        return 'false';
      }
      const isSameSpecies = (candidate: RecordedSpecies) =>
        candidate.speciesId === species.id ||
        candidate.speciesName === species.scientificName ||
        candidate.scientificName === species.scientificName;
      const biomass = biomassMeasurement;
      const tree = biomass?.trees?.find(isSameSpecies);
      if (tree) {
        return (optimisticValues[tree.id]?.[fieldId] ?? tree[fieldId]) ? 'true' : 'false';
      }
      const recorded =
        biomass?.additionalSpecies?.find(isSameSpecies) ??
        biomass?.quadrats?.flatMap((quadrat) => quadrat.species).find(isSameSpecies);
      return recorded?.[fieldId] ? 'true' : 'false';
    },
    [biomassMeasurement, optimisticValues]
  );

  const FlagCellEditor = useCallback(
    (fieldId: DraftFlagField) => {
      const FlagEditor = (context: TreeEditContext | DraftCellContext) => {
        const { row, isSaving, isCreating: isDraftRow } = context;
        const draftValue =
          fieldId === 'isDead'
            ? (draft?.isDead ?? 'false')
            : (draft?.[fieldId] ?? recordedSpeciesFlag(fieldId, draft?.species));
        return (
          <TextField
            disabled={isSaving}
            fullWidth
            id={`${isDraftRow ? 'add' : 'edit'}Tree-${fieldId}`}
            onChange={(event) => {
              const value = event.target.value;
              if (isDraftRow) {
                updateDraft({ [fieldId]: value });
                return;
              }
              if ('save' in context) {
                void context.save(value).catch(() => undefined);
              }
            }}
            select
            size='small'
            value={isDraftRow ? draftValue : row.original[fieldId] ? 'true' : 'false'}
          >
            <MenuItem value='true'>{strings.YES}</MenuItem>
            <MenuItem value='false'>{strings.NO}</MenuItem>
          </TextField>
        );
      };
      return FlagEditor;
    },
    [draft, recordedSpeciesFlag, strings.NO, strings.YES, updateDraft]
  );

  const invasiveEditor = useMemo(() => FlagCellEditor('isInvasive'), [FlagCellEditor]);
  const threatenedEditor = useMemo(() => FlagCellEditor('isThreatened'), [FlagCellEditor]);
  const deadEditor = useMemo(() => FlagCellEditor('isDead'), [FlagCellEditor]);

  const originOptions = useMemo(
    () =>
      [
        { value: 'Planted', label: strings.PLANTED },
        { value: 'PreExisting', label: strings.PRE_EXISTING },
        { value: 'NaturallyRegenerated', label: strings.NATURALLY_REGENERATED },
        { value: 'Unknown', label: strings.NON_PLANTED_UNKNOWN_ORIGIN },
      ] as const,
    [strings]
  );

  const PlantOriginEditor = useCallback(
    (context: TreeEditContext | DraftCellContext) => (
      <TextField
        disabled={context.isSaving}
        fullWidth
        select
        size='small'
        value={context.isCreating ? (draft?.plantOrigin ?? '') : (context.row.original.plantOrigin ?? '')}
        onChange={(event) => {
          const value = event.target.value as PlantOrigin;
          if (context.isCreating) {
            updateDraft({ plantOrigin: value });
          } else if ('save' in context) {
            void context.save(value).catch(() => undefined);
          }
        }}
      >
        {originOptions.map(({ value, label }) => (
          <MenuItem key={value} value={value}>
            {label}
          </MenuItem>
        ))}
      </TextField>
    ),
    [draft?.plantOrigin, originOptions, updateDraft]
  );

  const GrowthFormEditor = useCallback(
    ({ isCreating }: TreeEditContext | DraftCellContext) =>
      isCreating ? (
        <TextField
          fullWidth
          id='addTreeGrowthForm'
          onChange={(event) => updateDraft({ treeGrowthForm: event.target.value as DraftGrowthForm })}
          select
          size='small'
          value={draft?.treeGrowthForm ?? ''}
          slotProps={{
            select: { displayEmpty: true },
          }}
        >
          <MenuItem disabled value=''>
            {strings.SELECT}
          </MenuItem>
          <MenuItem value='Tree'>{strings.TREE}</MenuItem>
          <MenuItem value='Shrub'>{strings.SHRUB}</MenuItem>
        </TextField>
      ) : (
        <></>
      ),
    [draft?.treeGrowthForm, strings.SELECT, strings.SHRUB, strings.TREE, updateDraft]
  );

  /** Only the measurements the chosen growth form uses can be filled in. */
  const renderDraftMeasurement = useCallback(
    (fieldId: DraftMeasurementField) => {
      const isShrub = draft?.treeGrowthForm === 'Shrub';
      const enabled =
        fieldId === 'treeCrownDiameter'
          ? isCrownDiameterEditable(draft?.treeGrowthForm)
          : fieldId === 'shrubDiameter'
            ? isShrub
            : draft?.treeGrowthForm === 'Tree';
      const required = enabled && fieldId !== 'treeCrownDiameter';
      return (
        <TextField
          disabled={!enabled}
          fullWidth
          id={`addTree-${fieldId}`}
          onChange={(event) => updateDraft({ [fieldId]: event.target.value })}
          placeholder={required ? strings.REQUIRED : ''}
          size='small'
          sx={{ '& .MuiInputBase-root.Mui-disabled': { backgroundColor: theme.palette.TwClrBgSecondary } }}
          type='number'
          value={draft?.[fieldId] ?? ''}
          slotProps={{
            htmlInput: { min: 0 },
          }}
        />
      );
    },
    [draft, isCrownDiameterEditable, strings.REQUIRED, theme.palette.TwClrBgSecondary, updateDraft]
  );

  const measurementEditor = useCallback(
    (draftFieldId: DraftMeasurementField, saveFieldFor: (row: TreeRow) => string) => {
      const MeasurementEditor = ({ cell, save, cancel, isSaving, isCreating }: TreeEditContext) =>
        isCreating ? (
          renderDraftMeasurement(draftFieldId)
        ) : (
          <TextField
            autoFocus
            disabled={isSaving}
            defaultValue={(cell.getValue() as string | number | undefined) ?? ''}
            fullWidth
            onBlur={(event) => {
              void save(event.target.value).catch(() => undefined);
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                (event.target as HTMLInputElement).blur();
              } else if (event.key === 'Escape') {
                cancel();
              }
            }}
            size='small'
          />
        );
      return {
        editVariant: 'custom' as const,
        customEditComponent: MeasurementEditor,
        onSave: (row: TreeRow, value: unknown) => saveRecordedTree(saveFieldFor(row), row, value),
      };
    },
    [renderDraftMeasurement, saveRecordedTree]
  );

  const RemoveCell = useCallback(
    ({ row, isCreating }: EditableTableCellContext<TreeRow>) =>
      isCreating ? null : (
        <IconButton
          aria-label={strings.formatString(strings.REMOVE_SPECIES_NAMED, getTreeLabel(row.original)) as string}
          className={REMOVE_BUTTON_CLASS}
          onClick={() => setPendingRemoval(row.original)}
          size='small'
        >
          <Icon name='iconTrashCan' size='medium' style={{ fill: theme.palette.TwClrIcn }} />
        </IconButton>
      ),
    [strings, theme.palette.TwClrIcn]
  );

  const TreeNumberCell = useCallback(
    ({ row }: { row: { original: TreeRow } }) => <>{getTreeLabel(row.original)}</>,
    []
  );

  const GrowthFormCell = useCallback(
    ({ row }: { row: { original: TreeRow } }) => (
      <>{row.original.treeGrowthForm === 'Shrub' ? strings.SHRUB : strings.TREE}</>
    ),
    [strings]
  );

  const IsInvasiveCell = useCallback(
    ({ row }: { row: { original: TreeRow } }) => <>{row.original.isInvasive ? strings.YES : strings.NO}</>,
    [strings.YES, strings.NO]
  );

  const IsThreatenedCell = useCallback(
    ({ row }: { row: { original: TreeRow } }) => <>{row.original.isThreatened ? strings.YES : strings.NO}</>,
    [strings.YES, strings.NO]
  );

  const IsDeadCell = useCallback(
    ({ row }: { row: { original: TreeRow } }) => <>{row.original.isDead ? strings.YES : strings.NO}</>,
    [strings.YES, strings.NO]
  );

  const CrownDiameterCell = useCallback(
    ({ row }: { row: { original: TreeRow } }) => {
      if (row.original.treeGrowthForm === 'Shrub') {
        return <>{row.original.shrubDiameter ?? ''}</>;
      }
      return <>{forestType === 'Mangrove' ? (row.original.treeCrownDiameter ?? '') : ''}</>;
    },
    [forestType]
  );

  const BoleHeightCell = useCallback(
    ({ row }: { row: { original: TreeRow } }) => (
      <>{row.original.treeGrowthForm !== 'Shrub' && forestType !== 'Mangrove' ? (row.original.boleHeight ?? '') : ''}</>
    ),
    [forestType]
  );

  const [noteModalRow, setNoteModalRow] = useState<TreeRow | undefined>(undefined);

  const DescriptionCell = useCallback(
    ({ row, isCreating }: EditableTableCellContext<TreeRow>) =>
      isCreating ? null : (
        <IconButton size='small' onClick={() => setNoteModalRow(row.original)}>
          <Icon name='note' style={{ fill: theme.palette.TwClrIcn }} size='medium' />
        </IconButton>
      ),
    [theme.palette.TwClrIcn]
  );

  const columns = useMemo<TreeColumn[]>(
    () => [
      {
        id: 'treeNumber',
        accessorKey: 'treeNumber',
        header: strings.ID,
        enableEditing: false,
        Cell: TreeNumberCell,
      },
      {
        id: 'speciesName',
        accessorKey: 'speciesName',
        header: strings.SPECIES,
        renderDraftCell: renderDraftSpecies,
        editConfig: {
          editVariant: 'custom',
          customEditComponent: SpeciesCellEditor,
        },
      },
      {
        id: 'treeGrowthForm',
        accessorKey: 'treeGrowthForm',
        header: strings.GROWTH_FORM,
        enableEditing: (row) => row.id === DRAFT_ROW_ID,
        Cell: GrowthFormCell,
        renderDraftCell: GrowthFormEditor,
        editConfig: { editVariant: 'custom', customEditComponent: GrowthFormEditor },
      },
      {
        id: 'plantOrigin',
        accessorFn: (row) => originOptions.find((option) => option.value === row.plantOrigin)?.label,
        header: strings.PLANT_ORIGIN,
        renderDraftCell: PlantOriginEditor,
        editConfig: {
          editVariant: 'custom',
          customEditComponent: PlantOriginEditor,
          onSave: (row, value) => savePlantOrigin(row, value as PlantOrigin),
        },
      },
      {
        id: 'diameterAtBreastHeight',
        accessorKey: 'diameterAtBreastHeight',
        header: strings.DBH_CM,
        renderDraftCell: () => renderDraftMeasurement('diameterAtBreastHeight'),
        enableEditing: (row) => row.id === DRAFT_ROW_ID || row.original.treeGrowthForm !== 'Shrub',
        editConfig: measurementEditor('diameterAtBreastHeight', () => 'diameterAtBreastHeight'),
      },
      {
        id: 'pointOfMeasurement',
        accessorKey: 'pointOfMeasurement',
        header: strings.POM_M,
        renderDraftCell: () => renderDraftMeasurement('pointOfMeasurement'),
        enableEditing: (row) => row.id === DRAFT_ROW_ID || row.original.treeGrowthForm !== 'Shrub',
        editConfig: measurementEditor('pointOfMeasurement', () => 'pointOfMeasurement'),
      },
      {
        id: 'height',
        accessorKey: 'height',
        header: strings.HEIGHT_M,
        renderDraftCell: () => renderDraftMeasurement('height'),
        enableEditing: (row) => row.id === DRAFT_ROW_ID || row.original.treeGrowthForm !== 'Shrub',
        editConfig: measurementEditor('height', () => 'height'),
      },
      {
        id: 'crownDiameter',
        accessorFn: (row) => (row.treeGrowthForm === 'Shrub' ? row.shrubDiameter : row.treeCrownDiameter),
        header: strings.CROWN_DIAMETER_CM,
        Cell: CrownDiameterCell,
        renderDraftCell: () =>
          renderDraftMeasurement(draft?.treeGrowthForm === 'Shrub' ? 'shrubDiameter' : 'treeCrownDiameter'),
        enableEditing: (row) =>
          row.id === DRAFT_ROW_ID || row.original.treeGrowthForm === 'Shrub' || forestType === 'Mangrove',
        editConfig: measurementEditor(
          draft?.treeGrowthForm === 'Shrub' ? 'shrubDiameter' : 'treeCrownDiameter',
          (row) => (row.treeGrowthForm === 'Shrub' ? 'shrubDiameter' : 'treeCrownDiameter')
        ),
      },
      {
        id: 'boleHeight',
        accessorKey: 'boleHeight',
        header: strings.BOLE_HEIGHT_M,
        Cell: BoleHeightCell,
        // Bole height is only recorded for a tree's first stem.
        enableEditing: (row) =>
          row.original.treeGrowthForm !== 'Shrub' && row.original.stemNumber === 1 && forestType !== 'Mangrove',
        editConfig: {
          onSave: (row, value) =>
            saveRecordedTree('boleHeight', row, value === '' ? null : value).catch(() => undefined),
        },
      },
      {
        id: 'isInvasive',
        accessorFn: (row) => (row.isInvasive ? 'true' : 'false'),
        header: strings.INVASIVE,
        Cell: IsInvasiveCell,
        renderDraftCell: invasiveEditor,
        editConfig: {
          editVariant: 'custom',
          customEditComponent: invasiveEditor,
          onSave: (row, value) => saveBiomassSpecies('isInvasive', row, value),
        },
      },
      {
        id: 'isThreatened',
        accessorFn: (row) => (row.isThreatened ? 'true' : 'false'),
        header: strings.THREATENED,
        Cell: IsThreatenedCell,
        renderDraftCell: threatenedEditor,
        editConfig: {
          editVariant: 'custom',
          customEditComponent: threatenedEditor,
          onSave: (row, value) => saveBiomassSpecies('isThreatened', row, value),
        },
      },
      {
        id: 'isDead',
        accessorFn: (row) => (row.isDead ? 'true' : 'false'),
        header: strings.DEAD,
        Cell: IsDeadCell,
        renderDraftCell: deadEditor,
        editConfig: {
          editVariant: 'custom',
          customEditComponent: deadEditor,
          onSave: (row, value) => saveRecordedTree('isDead', row, value, value === 'true'),
        },
      },
      {
        id: 'description',
        accessorKey: 'description',
        header: strings.NOTES,
        Cell: DescriptionCell,
        enableEditing: (row) => row.id !== DRAFT_ROW_ID,
        editConfig: {
          onSave: (row, value) => saveRecordedTree('description', row, value).catch(() => undefined),
        },
      },
      {
        id: 'mrt-row-actions',
        header: '',
        size: 60,
        enableEditing: false,
        enableSorting: false,
        enableHiding: false,
        enableColumnActions: false,
        Cell: RemoveCell,
      },
    ],
    [
      saveRecordedTree,
      savePlantOrigin,
      PlantOriginEditor,
      originOptions,
      saveBiomassSpecies,
      SpeciesCellEditor,
      renderDraftSpecies,
      renderDraftMeasurement,
      RemoveCell,
      GrowthFormEditor,
      invasiveEditor,
      threatenedEditor,
      deadEditor,
      measurementEditor,
      draft?.treeGrowthForm,
      strings,
      forestType,
      TreeNumberCell,
      GrowthFormCell,
      CrownDiameterCell,
      BoleHeightCell,
      IsInvasiveCell,
      IsThreatenedCell,
      IsDeadCell,
      DescriptionCell,
    ]
  );

  const speciesChangeMessage = useCallback(
    (row: TreeRow, species: Species) => {
      const stemCount = stemsOfTree(row).length;
      const treeNumber = String(row.treeNumber);
      if (row.treeGrowthForm === 'Shrub') {
        return strings.formatString(strings.CHANGE_SHRUB_SPECIES_MESSAGE, treeNumber, species.scientificName) as string;
      }
      return stemCount > 1
        ? (strings.formatString(
            strings.CHANGE_TREE_SPECIES_MESSAGE_STEMS,
            treeNumber,
            species.scientificName,
            String(stemCount)
          ) as string)
        : (strings.formatString(strings.CHANGE_TREE_SPECIES_MESSAGE, treeNumber, species.scientificName) as string);
    },
    [strings, stemsOfTree]
  );

  const renderAddActions = useCallback(
    () =>
      draft === undefined ? (
        <Button
          icon='iconAdd'
          id='addTreeOrShrub'
          label={strings.ADD_TREE_OR_SHRUB}
          onClick={() => startAdding()}
          priority='ghost'
          type='productive'
        />
      ) : (
        <Box sx={{ display: 'flex', flex: 1, gap: 1, justifyContent: 'flex-end' }}>
          <Button
            id='cancelAddTreeOrShrub'
            label={strings.CANCEL}
            onClick={() => cancelAdding()}
            priority='secondary'
            size='medium'
            type='passive'
          />
          <Button
            disabled={!isDraftValid || savingDraftIds.includes(draft.id)}
            id='confirmAddTreeOrShrub'
            label={strings.ADD_TREE_OR_SHRUB}
            onClick={() => submitAdding()}
            size='medium'
          />
        </Box>
      ),
    [
      cancelAdding,
      draft,
      isDraftValid,
      savingDraftIds,
      startAdding,
      strings.ADD_TREE_OR_SHRUB,
      strings.CANCEL,
      submitAdding,
    ]
  );

  const treesWithData = useMemo(() => {
    return biomassMeasurement?.trees
      ?.filter((tree) => !removedTreeIds.includes(tree.id))
      .map((tree) => {
        const merged = { ...tree, ...(optimisticValues[tree.id] ?? {}) };
        const originEdit = originEdits[tree.id];
        return {
          ...merged,
          plantOrigin: originEdit?.pending?.value ?? originEdit?.persisted ?? tree.plantOrigin,
          speciesName: merged.speciesId
            ? (findSpeciesById(merged.speciesId)?.scientificName ?? merged.speciesName)
            : merged.speciesName,
        };
      });
  }, [biomassMeasurement?.trees, findSpeciesById, optimisticValues, originEdits, removedTreeIds]);

  return (
    <>
      {pendingMeasurement && (
        <DialogBox
          open={true}
          title={pendingMeasurement.label}
          size='medium'
          onClose={dismissMeasurementWarning}
          middleButtons={[
            <Button
              key='edit-value'
              id='editMeasurementValue'
              label={strings.EDIT_VALUE}
              priority='secondary'
              onClick={dismissMeasurementWarning}
            />,
            <Button
              key='keep-value'
              id='keepMeasurementValue'
              label={strings.KEEP_VALUE}
              type={'destructive'}
              onClick={() => {
                pendingMeasurement.keep();
                setPendingMeasurement(undefined);
              }}
            />,
          ]}
        >
          {strings.formatString(
            strings.UNEXPECTED_BIOMASS_MEASUREMENT,
            pendingMeasurement.value,
            pendingMeasurement.label
          )}
        </DialogBox>
      )}
      {pendingSpeciesChange && (
        <BiomassEditConfirmationModal
          confirmLabel={strings.CHANGE_SPECIES}
          details={treeDetails(pendingSpeciesChange.row, { includeSpeciesFlags: false })}
          detailsHeading={`${pendingSpeciesChange.row.speciesName ?? ''} \u2192 ${pendingSpeciesChange.species.scientificName}`}
          message={speciesChangeMessage(pendingSpeciesChange.row, pendingSpeciesChange.species)}
          onClose={() => setPendingSpeciesChange(undefined)}
          onConfirm={() => void confirmSpeciesChange()}
          title={strings.CHANGE_SPECIES_CONFIRMATION}
        />
      )}
      {pendingRemoval && (
        <BiomassEditConfirmationModal
          confirmLabel={strings.REMOVE}
          destructive
          details={treeDetails(pendingRemoval)}
          detailsHeading={pendingRemoval.speciesName ?? ''}
          message={strings.REMOVE_RECORDED_TREE_CONFIRMATION_MESSAGE}
          onClose={() => setPendingRemoval(undefined)}
          onConfirm={() => void confirmRemoval()}
          title={
            strings.formatString(
              pendingRemoval.treeGrowthForm === 'Shrub'
                ? strings.REMOVE_SHRUB_CONFIRMATION
                : strings.REMOVE_TREE_CONFIRMATION,
              getTreeLabel(pendingRemoval)
            ) as string
          }
        />
      )}
      {noteModalRow && (
        <TreeNoteModal
          description={noteModalRow.description ?? ''}
          onClose={() => setNoteModalRow(undefined)}
          onSave={(value) => {
            void saveRecordedTree('description', noteModalRow, value).catch(() => undefined);
          }}
        />
      )}
      <EditableTable<TreeRow>
        clearAllFiltersLabel={strings.CLEAR_ALL_FILTERS}
        columns={columns}
        data={treesWithData ?? []}
        creatingRow={
          isObserved && draft
            ? {
                id: draft.id,
                isDead: draft.isDead === 'true',
                isInvasive: draft.isInvasive === 'true',
                isThreatened: draft.isThreatened === 'true',
                treeGrowthForm: draft.treeGrowthForm ?? 'Tree',
                treeNumber: 0,
                stemNumber: 0,
                trunkNumber: 0,
              }
            : null
        }
        enableBottomToolbar
        renderBottomToolbarCustomActions={isObserved ? () => renderAddActions() : undefined}
        enableColumnPinning={true}
        enableEditing={true}
        enableSorting={true}
        enablePagination={false}
        enableTopToolbar={false}
        sx={{
          '&& .Mui-TableHeadCell-Content-Wrapper': { whiteSpace: 'nowrap' },
          [`& .${REMOVE_BUTTON_CLASS}`]: { opacity: 0, transition: 'opacity 150ms' },
          [`& tr:hover .${REMOVE_BUTTON_CLASS}, & tr:focus-within .${REMOVE_BUTTON_CLASS}`]: { opacity: 1 },
          '@media (hover: none)': { [`& .${REMOVE_BUTTON_CLASS}`]: { opacity: 1 } },
        }}
        tableOptions={{
          getRowId: (row) => String(row.id),
          initialState: {
            columnPinning: { right: ['mrt-row-actions'] },
            sorting: [{ id: 'speciesName', desc: false }],
          },
        }}
      />
    </>
  );
}
