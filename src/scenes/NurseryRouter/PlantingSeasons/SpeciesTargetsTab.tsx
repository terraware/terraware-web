import { type JSX, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { Box, Typography, useTheme } from '@mui/material';
import { Button, Dropdown, DropdownItem } from '@terraware/web-components';
import { useDeviceInfo } from '@terraware/web-components/utils';

import Card from 'src/components/common/Card';
import TextField from 'src/components/common/Textfield/Textfield';
import { useOrganizationSpecies } from 'src/hooks/useOrganizationSpecies';
import { useOrganization } from 'src/providers';
import {
  PlantingSeasonPayload,
  SpeciesTargetPayload,
  useDeleteSpeciesTargetMutation,
  useGetSpeciesTargetsQuery,
  useUpsertSpeciesTargetMutation,
} from 'src/queries/generated/plantingSeasons';
import {
  PlantingSitePayload,
  StratumResponsePayload,
  SubstratumResponsePayload,
} from 'src/queries/generated/plantingSites';
import strings from 'src/strings';
import { Species } from 'src/types/Species';
import { isManagerOrHigher } from 'src/utils/organization';
import useSnackbar from 'src/utils/useSnackbar';

import DeleteSpeciesGoalModal from './DeleteSpeciesGoalModal';
import PlantingSeasonEventLog from './PlantingSeasonEventLog';

type SpeciesTargetsTabProps = {
  plantingSeason: PlantingSeasonPayload;
  plantingSite: PlantingSitePayload;
};

const compareSpeciesScientificNames = (
  speciesById: Map<number, Species>,
  firstSpeciesId: number,
  secondSpeciesId: number
): number => {
  const firstName = speciesById.get(firstSpeciesId)?.scientificName ?? `#${firstSpeciesId}`;
  const secondName = speciesById.get(secondSpeciesId)?.scientificName ?? `#${secondSpeciesId}`;
  return firstName.localeCompare(secondName) || firstSpeciesId - secondSpeciesId;
};

const targetQuantityTextFieldSx = { width: '100px' };
const justSavedDurationMs = 3000;

const submitQuantityOnEnter = (key: string) => {
  if (key === 'Enter' && document.activeElement instanceof HTMLElement) {
    document.activeElement.blur();
  }
};

const getSpeciesTargetGridColumns = (readOnly: boolean, isMobile: boolean): string => {
  if (isMobile) {
    return readOnly ? 'minmax(0, 1fr) 80px' : 'minmax(0, 1fr) 80px 40px';
  }

  return readOnly ? '1fr 1fr' : '1fr 1fr 40px';
};

const SpeciesTargetsTab = ({ plantingSeason, plantingSite }: SpeciesTargetsTabProps): JSX.Element => {
  const theme = useTheme();
  const { data: speciesTargetsData } = useGetSpeciesTargetsQuery(plantingSeason.id);
  const { species } = useOrganizationSpecies();
  const { selectedOrganization } = useOrganization();

  const readOnly = plantingSeason.status === 'Closed' || !isManagerOrHigher(selectedOrganization);

  const targetsBySubstratum = useMemo(() => {
    const map = new Map<number, SpeciesTargetPayload[]>();
    (speciesTargetsData?.targets ?? []).forEach((target) => {
      const existing = map.get(target.substratumId) ?? [];
      existing.push(target);
      map.set(target.substratumId, existing);
    });
    return map;
  }, [speciesTargetsData]);

  return (
    <Box>
      {!readOnly && (
        <Box
          sx={{
            padding: theme.spacing(3, 3, 0, 3),
            backgroundColor: theme.palette.TwClrBaseWhite,
            borderTopLeftRadius: '8px',
            borderTopRightRadius: '8px',
          }}
        >
          <Typography
            color={theme.palette.TwClrTxtSecondary}
            sx={{
              fontSize: '14px',
            }}
          >
            {strings.SET_SPECIES_TARGETS_DESCRIPTION}
          </Typography>
        </Box>
      )}
      {(plantingSite.strata ?? []).map((stratum, index) => (
        <StratumSection
          key={stratum.id}
          stratum={stratum}
          targetsBySubstratum={targetsBySubstratum}
          species={species}
          plantingSeasonId={plantingSeason.id}
          readOnly={readOnly}
          isFirst={index === 0}
        />
      ))}
      <PlantingSeasonEventLog plantingSeasonId={plantingSeason.id} />
    </Box>
  );
};

type StratumSectionProps = {
  stratum: StratumResponsePayload;
  targetsBySubstratum: Map<number, SpeciesTargetPayload[]>;
  species: Species[];
  plantingSeasonId: number;
  readOnly: boolean;
  isFirst: boolean;
};

const StratumSection = ({
  stratum,
  targetsBySubstratum,
  species,
  plantingSeasonId,
  readOnly,
  isFirst,
}: StratumSectionProps): JSX.Element => {
  const theme = useTheme();
  const [savingSpeciesCount, setSavingSpeciesCount] = useState(0);
  const [justSaved, setJustSaved] = useState(false);
  const justSavedTimeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const stratumTotal = useMemo(() => {
    return stratum.substrata.reduce((sum, substratum) => {
      const targets = targetsBySubstratum.get(substratum.id) ?? [];
      return sum + targets.reduce((s, t) => s + t.quantity, 0);
    }, 0);
  }, [stratum, targetsBySubstratum]);

  const onSpeciesTargetSavingChange = useCallback((isSaving: boolean) => {
    if (isSaving) {
      setJustSaved(false);
      if (justSavedTimeoutRef.current) {
        clearTimeout(justSavedTimeoutRef.current);
      }
    }

    setSavingSpeciesCount((current) => Math.max(0, current + (isSaving ? 1 : -1)));
  }, []);

  const onSpeciesTargetSaved = useCallback(() => {
    setJustSaved(true);
    if (justSavedTimeoutRef.current) {
      clearTimeout(justSavedTimeoutRef.current);
    }
    justSavedTimeoutRef.current = setTimeout(() => setJustSaved(false), justSavedDurationMs);
  }, []);

  useEffect(
    () => () => {
      if (justSavedTimeoutRef.current) {
        clearTimeout(justSavedTimeoutRef.current);
      }
    },
    []
  );

  const saveStatusText = savingSpeciesCount > 0 ? strings.SAVING : justSaved ? strings.JUST_SAVED : undefined;

  return (
    <Card
      flushMobile
      radius={isFirst ? `0 0 ${theme.spacing(1)} ${theme.spacing(1)}` : theme.spacing(1)}
      style={{ display: 'flex', flexDirection: 'column', flexGrow: 1, paddingBottom: 0, marginBottom: 3 }}
    >
      <Box
        sx={{
          backgroundColor: theme.palette.TwClrBaseGray025,
          borderBottom: `1px solid ${theme.palette.TwClrBrdrTertiary}`,
          padding: theme.spacing(1, 2),
          display: 'flex',
          alignItems: 'center',
          gap: theme.spacing(1),
        }}
      >
        <Typography
          color={theme.palette.TwClrBaseBlack}
          sx={{
            fontSize: '16px',
            fontWeight: 600,
          }}
        >
          {stratum.name}
        </Typography>
        {(stratumTotal || 0) > 0 && (
          <Typography
            color={theme.palette.TwClrBaseBlack}
            sx={{
              fontSize: '14px',
              fontWeight: 400,
            }}
          >
            {`${stratumTotal.toLocaleString()} ${strings.TARGET_PLANTS}`}
          </Typography>
        )}
        {saveStatusText && (
          <Typography
            color={theme.palette.TwClrBaseBlack}
            sx={{
              fontSize: '14px',
              fontWeight: 400,
            }}
          >
            {saveStatusText}
          </Typography>
        )}
      </Box>
      {stratum.substrata.map((substratum) => (
        <SubstratumSection
          key={substratum.id}
          substratum={substratum}
          targets={targetsBySubstratum.get(substratum.id) ?? []}
          species={species}
          plantingSeasonId={plantingSeasonId}
          readOnly={readOnly}
          onSpeciesTargetSavingChange={onSpeciesTargetSavingChange}
          onSpeciesTargetSaved={onSpeciesTargetSaved}
        />
      ))}
    </Card>
  );
};

type SubstratumSectionProps = {
  substratum: SubstratumResponsePayload;
  targets: SpeciesTargetPayload[];
  species: Species[];
  plantingSeasonId: number;
  readOnly: boolean;
  onSpeciesTargetSavingChange: (isSaving: boolean) => void;
  onSpeciesTargetSaved: () => void;
};

const SubstratumSection = ({
  substratum,
  targets,
  species,
  plantingSeasonId,
  readOnly,
  onSpeciesTargetSavingChange,
  onSpeciesTargetSaved,
}: SubstratumSectionProps): JSX.Element => {
  const theme = useTheme();
  const { isMobile } = useDeviceInfo();
  const [addingSpecies, setAddingSpecies] = useState(false);

  const substratumTotal = useMemo(() => targets.reduce((sum, t) => sum + t.quantity, 0), [targets]);

  const usedSpeciesIds = useMemo(() => new Set(targets.map((t) => t.speciesId)), [targets]);

  const speciesById = useMemo(() => new Map(species.map((s) => [s.id, s])), [species]);

  const availableSpecies = useMemo(
    () =>
      species
        .filter((s) => !usedSpeciesIds.has(s.id))
        .sort((a, b) => compareSpeciesScientificNames(speciesById, a.id, b.id)),
    [species, speciesById, usedSpeciesIds]
  );

  const sortedTargets = useMemo(
    () => [...targets].sort((a, b) => compareSpeciesScientificNames(speciesById, a.speciesId, b.speciesId)),
    [speciesById, targets]
  );

  const hasSpeciesTargetRows = targets.length > 0 || addingSpecies;
  const speciesTargetGridColumns = getSpeciesTargetGridColumns(readOnly, isMobile);
  const mobileSpeciesTargetColumnGap = isMobile ? theme.spacing(3) : undefined;

  return (
    <Box
      sx={{
        marginBottom: theme.spacing(3),
      }}
    >
      <Box
        sx={{
          backgroundColor: theme.palette.TwClrBaseGray025,
          padding: theme.spacing(1, 2),
          display: 'flex',
          alignItems: 'center',
          gap: theme.spacing(1),
        }}
      >
        <Typography
          color={theme.palette.TwClrTxtSecondary}
          sx={{
            fontSize: '16px',
            fontWeight: 500,
          }}
        >
          {substratum.name}
        </Typography>
        {substratumTotal > 0 && (
          <Typography
            color={theme.palette.TwClrTxtSecondary}
            sx={{
              fontSize: '14px',
              fontWeight: 400,
            }}
          >
            {`${substratumTotal.toLocaleString()} ${strings.TARGET_PLANTS}`}
          </Typography>
        )}
      </Box>
      {!hasSpeciesTargetRows ? (
        <Box
          sx={{
            padding: theme.spacing(2),
            textAlign: 'center',
          }}
        >
          <Typography
            sx={{
              fontSize: '14px',
            }}
          >
            {strings.NO_SPECIES_TARGETS_FOR_SUBSTRATUM}
          </Typography>
        </Box>
      ) : (
        <Box>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: speciesTargetGridColumns,
              columnGap: mobileSpeciesTargetColumnGap,
              padding: theme.spacing(2, 2),
              borderBottom: `2px solid ${theme.palette.TwClrBrdrSecondary}`,
            }}
          >
            <Typography
              color={theme.palette.TwClrTxt}
              sx={{
                fontSize: '14px',
                fontWeight: 600,
              }}
            >
              {strings.SPECIES}
            </Typography>
            <Typography
              color={theme.palette.TwClrTxt}
              sx={{
                fontSize: '14px',
                fontWeight: 600,
              }}
            >
              {strings.TARGET_QUANTITY}
            </Typography>
            {!readOnly && <Box />}
          </Box>
          {sortedTargets.map((target, index) => (
            <SpeciesTargetRow
              key={`${target.substratumId}-${target.speciesId}`}
              target={target}
              species={species}
              plantingSeasonId={plantingSeasonId}
              index={index}
              readOnly={readOnly}
              onSpeciesTargetSavingChange={onSpeciesTargetSavingChange}
              onSpeciesTargetSaved={onSpeciesTargetSaved}
            />
          ))}
          {addingSpecies && (
            <AddSpeciesRow
              substratumId={substratum.id}
              plantingSeasonId={plantingSeasonId}
              availableSpecies={availableSpecies}
              index={sortedTargets.length}
              onRemove={() => setAddingSpecies(false)}
              onSpeciesTargetSavingChange={onSpeciesTargetSavingChange}
              onSpeciesTargetSaved={onSpeciesTargetSaved}
            />
          )}
        </Box>
      )}
      {!readOnly && (
        <Box>
          {!addingSpecies && (
            <Button
              icon='iconAdd'
              label={strings.ADD_SPECIES}
              onClick={() => setAddingSpecies(true)}
              priority='ghost'
              type='productive'
              disabled={availableSpecies.length === 0}
            />
          )}
        </Box>
      )}
    </Box>
  );
};

type SpeciesTargetRowProps = {
  target: SpeciesTargetPayload;
  species: Species[];
  plantingSeasonId: number;
  index: number;
  readOnly: boolean;
  onSpeciesTargetSavingChange: (isSaving: boolean) => void;
  onSpeciesTargetSaved: () => void;
};

const SpeciesTargetRow = ({
  target,
  species,
  plantingSeasonId,
  index,
  readOnly,
  onSpeciesTargetSavingChange,
  onSpeciesTargetSaved,
}: SpeciesTargetRowProps): JSX.Element => {
  const theme = useTheme();
  const { isMobile } = useDeviceInfo();
  const snackbar = useSnackbar();
  const [editing, setEditing] = useState(false);
  const [draftQuantity, setDraftQuantity] = useState<string>(target.quantity.toString());
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [upsertSpeciesTarget, { isLoading: isUpserting }] = useUpsertSpeciesTargetMutation();
  const [deleteSpeciesTarget, { isLoading: isDeleting }] = useDeleteSpeciesTargetMutation();

  const speciesInfo = useMemo(() => species.find((s) => s.id === target.speciesId), [species, target.speciesId]);

  const onSave = async () => {
    const parsed = Number(draftQuantity);
    if (Number.isNaN(parsed) || parsed < 0) {
      setDraftQuantity(target.quantity.toString());
      setEditing(false);
      return;
    }
    if (parsed === target.quantity) {
      setEditing(false);
      return;
    }
    let saved = false;
    onSpeciesTargetSavingChange(true);
    try {
      await upsertSpeciesTarget({
        plantingSeasonId,
        upsertPlantingSeasonSpeciesTargetRequestPayload: {
          quantity: parsed,
          speciesId: target.speciesId,
          substratumId: target.substratumId,
        },
      }).unwrap();
      saved = true;
    } catch (e) {
      snackbar.toastError();
      setDraftQuantity(target.quantity.toString());
    } finally {
      onSpeciesTargetSavingChange(false);
      if (saved) {
        onSpeciesTargetSaved();
      }
      setEditing(false);
    }
  };

  const onDelete = async () => {
    let saved = false;
    onSpeciesTargetSavingChange(true);
    try {
      await deleteSpeciesTarget({
        plantingSeasonId,
        speciesId: target.speciesId,
        substratumId: target.substratumId,
      }).unwrap();
      saved = true;
      setConfirmingDelete(false);
    } catch (e) {
      snackbar.toastError();
    } finally {
      onSpeciesTargetSavingChange(false);
      if (saved) {
        onSpeciesTargetSaved();
      }
    }
  };

  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: getSpeciesTargetGridColumns(readOnly, isMobile),
        alignItems: 'center',
        columnGap: isMobile ? theme.spacing(3) : undefined,
        padding: theme.spacing(1, 2),
        backgroundColor: index % 2 === 0 ? theme.palette.TwClrBgSecondary : 'transparent',
      }}
    >
      <Box
        sx={{
          minWidth: 0,
        }}
      >
        <Typography
          color={theme.palette.TwClrBaseBlack}
          sx={{
            fontSize: '16px',
            fontWeight: 400,
          }}
        >
          {speciesInfo?.scientificName ?? `#${target.speciesId}`}
        </Typography>
        {speciesInfo?.commonName && (
          <Typography
            color={theme.palette.TwClrTxtSecondary}
            sx={{
              fontSize: '14px',
              fontWeight: 400,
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
          gap: theme.spacing(0.5),
        }}
      >
        {readOnly ? (
          <Typography
            sx={{
              fontSize: '16px',
              fontWeight: 400,
            }}
          >
            {target.quantity.toLocaleString()}
          </Typography>
        ) : editing ? (
          <TextField
            id={`target-${target.substratumId}-${target.speciesId}`}
            type='number'
            label=''
            value={draftQuantity}
            onChange={(value) => setDraftQuantity(String(value ?? ''))}
            onBlur={() => void onSave()}
            onKeyDown={submitQuantityOnEnter}
            min={0}
            autoFocus
            sx={isMobile ? { width: '80px' } : targetQuantityTextFieldSx}
          />
        ) : (
          <>
            <Typography
              sx={{
                fontSize: '16px',
                fontWeight: 400,
              }}
            >
              {target.quantity.toLocaleString()}
            </Typography>
            <Button
              icon='iconEdit'
              onClick={() => {
                setDraftQuantity(target.quantity.toString());
                setEditing(true);
              }}
              priority='ghost'
              size='small'
              type='passive'
              disabled={isUpserting}
            />
          </>
        )}
      </Box>
      {!readOnly && (
        <>
          <Button
            icon='iconTrashCan'
            onClick={() => setConfirmingDelete(true)}
            priority='ghost'
            size='small'
            type='passive'
            disabled={isDeleting}
          />
          <DeleteSpeciesGoalModal
            open={confirmingDelete}
            speciesName={speciesInfo?.scientificName ?? `#${target.speciesId}`}
            onClose={() => setConfirmingDelete(false)}
            onConfirm={() => void onDelete()}
          />
        </>
      )}
    </Box>
  );
};

type AddSpeciesRowProps = {
  substratumId: number;
  plantingSeasonId: number;
  availableSpecies: Species[];
  index: number;
  onRemove: () => void;
  onSpeciesTargetSavingChange: (isSaving: boolean) => void;
  onSpeciesTargetSaved: () => void;
};

const AddSpeciesRow = ({
  substratumId,
  plantingSeasonId,
  availableSpecies,
  index,
  onRemove,
  onSpeciesTargetSavingChange,
  onSpeciesTargetSaved,
}: AddSpeciesRowProps): JSX.Element => {
  const theme = useTheme();
  const { isMobile } = useDeviceInfo();
  const snackbar = useSnackbar();
  const rowRef = useRef<HTMLDivElement>(null);
  const skipQuantityBlurSaveRef = useRef(false);
  const [selectedSpeciesId, setSelectedSpeciesId] = useState<number | undefined>();
  const [quantity, setQuantity] = useState<string>('');
  const [upsertSpeciesTarget, { isLoading: isUpserting }] = useUpsertSpeciesTargetMutation();
  const showQuantityInput = selectedSpeciesId !== undefined;
  const showQuantitySlot = !isMobile || showQuantityInput;

  const options = useMemo<DropdownItem[]>(
    () =>
      availableSpecies.map((s) => ({
        label: s.scientificName,
        value: s.id,
      })),
    [availableSpecies]
  );

  const onSave = async () => {
    if (skipQuantityBlurSaveRef.current) {
      skipQuantityBlurSaveRef.current = false;
      return;
    }
    if (selectedSpeciesId === undefined || quantity === '') {
      return;
    }
    const parsed = Number(quantity);
    if (Number.isNaN(parsed) || parsed < 0) {
      return;
    }
    let saved = false;
    onSpeciesTargetSavingChange(true);
    try {
      await upsertSpeciesTarget({
        plantingSeasonId,
        upsertPlantingSeasonSpeciesTargetRequestPayload: {
          quantity: parsed,
          speciesId: selectedSpeciesId,
          substratumId,
        },
      }).unwrap();
      saved = true;
      onRemove();
    } catch (e) {
      snackbar.toastError();
    } finally {
      onSpeciesTargetSavingChange(false);
      if (saved) {
        onSpeciesTargetSaved();
      }
    }
  };

  const onSpeciesChange = (value: string | number | undefined) => {
    if (value === undefined || value === '') {
      setSelectedSpeciesId(undefined);
      setQuantity('');
      return;
    }

    const speciesId = Number(value);
    setSelectedSpeciesId(speciesId);
    if (speciesId !== selectedSpeciesId) {
      setQuantity('0');
    }
  };

  const onQuantityChange = (value: unknown) => {
    setQuantity(String(value ?? ''));
  };

  const scrollRowIntoView = () => {
    rowRef.current?.scrollIntoView({ block: 'center' });
  };

  return (
    <Box
      ref={rowRef}
      onFocusCapture={scrollRowIntoView}
      onMouseDownCapture={scrollRowIntoView}
      onTouchStartCapture={scrollRowIntoView}
      sx={{
        display: isMobile ? 'flex' : 'grid',
        gridTemplateColumns: isMobile ? undefined : '1fr 1fr 40px',
        alignItems: 'center',
        flexWrap: isMobile ? 'wrap' : undefined,
        gap: isMobile ? theme.spacing(1) : undefined,
        padding: theme.spacing(1, 2),
        backgroundColor: index % 2 === 0 ? theme.palette.TwClrBgSecondary : 'transparent',
      }}
    >
      <Box
        sx={{
          maxWidth: '100%',
          width: isMobile ? (showQuantityInput ? '100%' : undefined) : '300px',
          flex: isMobile && !showQuantityInput ? '1 1 0' : undefined,
          flexBasis: isMobile && showQuantityInput ? '100%' : undefined,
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
          disabled={isUpserting}
          sx={{
            backgroundColor: theme.palette.TwClrBaseWhite,
            borderRadius: '8px',
          }}
        />
      </Box>
      {showQuantitySlot && (
        <Box
          sx={{
            width: '100px',
            flexShrink: 0,
          }}
        >
          {showQuantityInput && (
            <TextField
              id={`add-quantity-${substratumId}`}
              type='number'
              label=''
              value={quantity}
              onChange={onQuantityChange}
              onBlur={() => void onSave()}
              onKeyDown={submitQuantityOnEnter}
              min={0}
              autoFocus
              sx={targetQuantityTextFieldSx}
              disabled={isUpserting}
            />
          )}
        </Box>
      )}
      <Box
        onMouseDown={(event) => {
          event.preventDefault();
          skipQuantityBlurSaveRef.current = true;
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            skipQuantityBlurSaveRef.current = true;
          }
        }}
        sx={{
          display: isMobile ? 'flex' : 'contents',
        }}
      >
        <Button
          icon='iconTrashCan'
          onClick={onRemove}
          priority='ghost'
          size='small'
          type='passive'
          disabled={isUpserting}
        />
      </Box>
    </Box>
  );
};

export default SpeciesTargetsTab;
