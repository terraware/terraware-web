import { type JSX, useMemo, useState } from 'react';

import { Box, Typography, useTheme } from '@mui/material';
import { Button, Dropdown, DropdownItem, Icon } from '@terraware/web-components';

import Link from 'src/components/common/Link';
import TextField from 'src/components/common/Textfield/Textfield';
import { useOrganizationSpecies } from 'src/hooks/useOrganizationSpecies';
import {
  PlantingSitePayload,
  PlantingSiteSpeciesTargetPayload,
  useDeletePlantingSiteSpeciesTargetMutation,
  useListPlantingSiteSpeciesTargetsQuery,
  useUpdatePlantingSiteSpeciesTargetMutation,
} from 'src/queries/generated/plantingSites';
import strings from 'src/strings';
import useDeviceInfo from 'src/utils/useDeviceInfo';
import { useNumberFormatter } from 'src/utils/useNumberFormatter';
import useSnackbar from 'src/utils/useSnackbar';

import PlantingPlanAssignStrataModal from './PlantingPlanAssignStrataModal';
import PlantingPlanPlantsChip from './PlantingPlanPlantsChip';

const PLACEHOLDER = '-';
const SPECIES_MIN_WIDTH = 440;
const SPECIES_MIN_WIDTH_MOBILE = 390;

export type PlantingPlanSpeciesSectionProps = {
  plantingSite: PlantingSitePayload;
  canEdit: boolean;
};

const PlantingPlanSpeciesSection = ({ plantingSite, canEdit }: PlantingPlanSpeciesSectionProps): JSX.Element => {
  const theme = useTheme();
  const numberFormatter = useNumberFormatter();
  const snackbar = useSnackbar();
  const { isMobile } = useDeviceInfo();
  const { species, findSpeciesById } = useOrganizationSpecies();
  const { data: speciesTargetsData } = useListPlantingSiteSpeciesTargetsQuery(plantingSite.id);
  const [updateSpeciesTarget] = useUpdatePlantingSiteSpeciesTargetMutation();
  const [deleteSpeciesTarget] = useDeletePlantingSiteSpeciesTargetMutation();

  const [assigningSpeciesId, setAssigningSpeciesId] = useState<number | undefined>();
  const [addingSpecies, setAddingSpecies] = useState(false);

  const targets = useMemo(() => speciesTargetsData?.targets ?? [], [speciesTargetsData]);

  const usedSpeciesIds = useMemo(() => new Set(targets.map((entry) => entry.speciesId)), [targets]);

  const availableOptions = useMemo<DropdownItem[]>(
    () =>
      species
        .filter((entry) => !usedSpeciesIds.has(entry.id))
        .map((entry) => ({ label: entry.scientificName ?? `#${entry.id}`, value: entry.id }))
        .sort((a, b) => a.label.localeCompare(b.label)),
    [species, usedSpeciesIds]
  );

  const totalPlants = useMemo(() => targets.reduce((sum, entry) => sum + (entry.targetPlants ?? 0), 0), [targets]);

  const stratumName = (stratumId: number) => (plantingSite.strata ?? []).find((s) => s.id === stratumId)?.name;

  // Returns true only when the update succeeded, so callers can keep the editor open on failure
  // instead of discarding the user's input.
  const upsertTarget = async (speciesId: number, stratumIds: number[], targetPlants?: number): Promise<boolean> => {
    try {
      await updateSpeciesTarget({
        plantingSiteId: plantingSite.id,
        speciesId,
        updatePlantingSiteSpeciesTargetRequestPayload: { stratumIds, targetPlants },
      }).unwrap();
      return true;
    } catch (e) {
      snackbar.toastError();
      return false;
    }
  };

  const onDelete = async (speciesId: number) => {
    try {
      await deleteSpeciesTarget({ plantingSiteId: plantingSite.id, speciesId }).unwrap();
    } catch (e) {
      snackbar.toastError();
    }
  };

  const assigningTarget = targets.find((entry) => entry.speciesId === assigningSpeciesId);
  const showAddSpeciesRow = targets.length === 0 || addingSpecies;

  return (
    <Box
      sx={{
        flex: 1,
        minWidth: 0,
      }}
    >
      {assigningSpeciesId !== undefined && (
        <PlantingPlanAssignStrataModal
          plantingSite={plantingSite}
          speciesId={assigningSpeciesId}
          targetPlants={assigningTarget?.targetPlants}
          initialStratumIds={assigningTarget?.stratumIds ?? []}
          onClose={() => setAssigningSpeciesId(undefined)}
        />
      )}

      <Typography
        color={theme.palette.TwClrTxtSecondary}
        sx={{
          fontSize: '14px',
          marginBottom: theme.spacing(2),
        }}
      >
        {strings.SELECT_SPECIES_TO_PLANT_DESCRIPTION}
      </Typography>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: theme.spacing(1),
          marginBottom: theme.spacing(2),
        }}
      >
        <Icon name='iconMyLocation' size='medium' fillColor={theme.palette.TwClrIcnSecondary} />
        <Typography
          color={theme.palette.TwClrBaseBlack}
          sx={{
            fontSize: '16px',
            fontWeight: 600,
            flex: 1,
          }}
        >
          {strings.SPECIES_TO_PLANT}
        </Typography>
        <PlantingPlanPlantsChip plants={totalPlants} />
        <Box
          sx={{
            backgroundColor: theme.palette.TwClrBaseOrange200,
            borderRadius: '16px',
            padding: theme.spacing(0.5, 1.5),
          }}
        >
          <Typography
            color={theme.palette.TwClrTxt}
            sx={{
              fontSize: '14px',
              fontWeight: 500,
              whiteSpace: 'nowrap',
            }}
          >
            {strings.formatString(strings.X_SPECIES, numberFormatter.format(targets.length)).toString()}
          </Typography>
        </Box>
      </Box>

      <Box sx={{ overflowX: 'auto' }}>
        <Box
          sx={{
            border: `1px solid ${theme.palette.TwClrBrdrTertiary}`,
            minWidth: `${isMobile ? SPECIES_MIN_WIDTH_MOBILE : SPECIES_MIN_WIDTH}px`,
          }}
        >
          {targets.map((target) => (
            <SpeciesRow
              key={target.speciesId}
              target={target}
              name={findSpeciesById(target.speciesId)?.scientificName ?? `#${target.speciesId}`}
              commonName={findSpeciesById(target.speciesId)?.commonName}
              stratumName={stratumName}
              onUpdateTarget={(targetPlants) => void upsertTarget(target.speciesId, target.stratumIds, targetPlants)}
              onAssignStrata={() => setAssigningSpeciesId(target.speciesId)}
              onDelete={() => void onDelete(target.speciesId)}
              canEdit={canEdit}
            />
          ))}

          {canEdit &&
            (showAddSpeciesRow ? (
              <AddSpeciesRow
                options={availableOptions}
                onCancel={targets.length > 0 ? () => setAddingSpecies(false) : undefined}
                onAdd={async (speciesId, targetPlants) => {
                  const succeeded = await upsertTarget(speciesId, [], targetPlants);
                  if (succeeded) {
                    setAddingSpecies(false);
                  }
                }}
              />
            ) : (
              <Box
                sx={{
                  padding: theme.spacing(1.5, 2),
                }}
              >
                <Button
                  icon='iconAdd'
                  label={strings.ADD_SPECIES}
                  onClick={() => setAddingSpecies(true)}
                  priority='ghost'
                  type='productive'
                  disabled={availableOptions.length === 0}
                />
              </Box>
            ))}

          {!canEdit && targets.length === 0 && (
            <Box
              sx={{
                padding: theme.spacing(1.5, 2),
              }}
            >
              <Typography
                color={theme.palette.TwClrTxt}
                sx={{
                  fontSize: '16px',
                }}
              >
                {PLACEHOLDER}
              </Typography>
            </Box>
          )}
        </Box>
      </Box>
    </Box>
  );
};

type SpeciesRowProps = {
  target: PlantingSiteSpeciesTargetPayload;
  name: string;
  commonName?: string;
  stratumName: (stratumId: number) => string | undefined;
  onUpdateTarget: (targetPlants?: number) => void;
  onAssignStrata: () => void;
  onDelete: () => void;
  canEdit: boolean;
};

const SpeciesRow = ({
  target,
  name,
  commonName,
  stratumName,
  onUpdateTarget,
  onAssignStrata,
  onDelete,
  canEdit,
}: SpeciesRowProps): JSX.Element => {
  const theme = useTheme();
  const numberFormatter = useNumberFormatter();
  const { isMobile } = useDeviceInfo();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');

  const commit = () => {
    setEditing(false);
    const trimmed = draft.trim();
    if (trimmed === '') {
      if (target.targetPlants !== undefined) {
        onUpdateTarget(undefined);
      }
      return;
    }
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed) || parsed <= 0 || parsed === target.targetPlants) {
      return;
    }
    onUpdateTarget(parsed);
  };

  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: theme.spacing(isMobile ? 1 : 2),
        padding: theme.spacing(1.5, 2),
        borderBottom: `1px solid ${theme.palette.TwClrBrdrTertiary}`,
      }}
    >
      <Box
        sx={{
          flex: 1,
          minWidth: 0,
          marginRight: isMobile ? theme.spacing(1) : 0,
        }}
      >
        <Typography
          color={theme.palette.TwClrTxt}
          sx={[
            {
              fontSize: '16px',
              fontWeight: 600,
            },
            isMobile && { overflowWrap: 'anywhere' },
          ]}
        >
          {name}
        </Typography>
        {commonName && (
          <Typography
            color={theme.palette.TwClrTxt}
            sx={[
              {
                fontSize: '14px',
              },
              isMobile && { overflowWrap: 'anywhere' },
            ]}
          >
            {commonName}
          </Typography>
        )}
      </Box>

      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: theme.spacing(0.5),
          width: isMobile ? '84px' : '90px',
          flexShrink: 0,
          justifyContent: 'flex-end',
        }}
      >
        {editing ? (
          <TextField
            id={`species-target-${target.speciesId}`}
            type='number'
            label=''
            value={draft}
            onChange={(next) => setDraft(String(next ?? ''))}
            onBlur={commit}
            onKeyDown={(key: string) => {
              if (key === 'Enter' && document.activeElement instanceof HTMLElement) {
                document.activeElement.blur();
              }
            }}
            min={0}
            autoFocus
            sx={{ width: '72px' }}
          />
        ) : (
          <>
            <Typography
              color={theme.palette.TwClrTxt}
              sx={{
                fontSize: '16px',
              }}
            >
              {target.targetPlants === undefined ? PLACEHOLDER : numberFormatter.format(target.targetPlants)}
            </Typography>
            {canEdit && (
              <Button
                icon='iconEdit'
                onClick={() => {
                  setDraft(target.targetPlants === undefined ? '' : String(target.targetPlants));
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

      <Box
        sx={[
          {
            width: isMobile ? 'auto' : '180px',
            minWidth: 0,
            flexShrink: isMobile ? 'inherit' : 0,
            textAlign: isMobile ? 'left' : 'right',
            alignItems: isMobile ? 'flex-start' : 'flex-end',
          },
          isMobile && { overflowWrap: 'anywhere' },
        ]}
      >
        {target.stratumIds.length === 0 ? (
          canEdit ? (
            <Link onClick={onAssignStrata}>{strings.ASSIGN_STRATA}</Link>
          ) : (
            <Typography
              color={theme.palette.TwClrTxtSecondary}
              sx={{
                fontSize: '14px',
              }}
            >
              {PLACEHOLDER}
            </Typography>
          )
        ) : (
          <Box
            sx={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: isMobile ? 'flex-start' : 'flex-end',
            }}
          >
            {target.stratumIds.map((stratumId) =>
              canEdit ? (
                <Link key={stratumId} onClick={onAssignStrata} style={{ fontWeight: 400, textDecoration: 'underline' }}>
                  {stratumName(stratumId) ?? `#${stratumId}`}
                </Link>
              ) : (
                <Typography
                  key={stratumId}
                  color={theme.palette.TwClrTxtSecondary}
                  sx={{
                    fontSize: '14px',
                    fontWeight: 400,
                  }}
                >
                  {stratumName(stratumId) ?? `#${stratumId}`}
                </Typography>
              )
            )}
          </Box>
        )}
      </Box>

      {canEdit && <Button icon='iconTrashCan' onClick={onDelete} priority='ghost' size='small' type='passive' />}
    </Box>
  );
};

type AddSpeciesRowProps = {
  options: DropdownItem[];
  onCancel?: () => void;
  onAdd: (speciesId: number, targetPlants?: number) => Promise<void>;
};

const AddSpeciesRow = ({ options, onCancel, onAdd }: AddSpeciesRowProps): JSX.Element => {
  const theme = useTheme();
  const { isMobile } = useDeviceInfo();
  const [selectedSpeciesId, setSelectedSpeciesId] = useState<number | undefined>();
  const [targetInput, setTargetInput] = useState('');

  const onConfirm = () => {
    if (selectedSpeciesId === undefined) {
      return;
    }
    const trimmed = targetInput.trim();
    const parsed = Number(trimmed);
    const targetPlants = trimmed !== '' && Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
    void onAdd(selectedSpeciesId, targetPlants);
  };

  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: theme.spacing(1),
        padding: theme.spacing(1.5, 2),
        borderBottom: `1px solid ${theme.palette.TwClrBrdrTertiary}`,
      }}
    >
      <Box
        sx={{
          flex: 1,
          minWidth: 0,
        }}
      >
        <Dropdown
          id='add-species'
          placeholder={strings.SPECIES}
          options={options}
          selectedValue={selectedSpeciesId}
          onChange={(value) => setSelectedSpeciesId(value === undefined || value === '' ? undefined : Number(value))}
          fullWidth
          autocomplete
          hideClearIcon
        />
      </Box>
      <Box
        sx={{
          width: isMobile ? '66px' : '100px',
          flexShrink: 0,
        }}
      >
        <TextField
          id='add-species-target'
          type='number'
          label=''
          placeholder={strings.TARGET}
          value={targetInput}
          onChange={(next) => setTargetInput(String(next ?? ''))}
          min={0}
        />
      </Box>
      <Button
        icon='iconAdd'
        onClick={onConfirm}
        priority='ghost'
        size='medium'
        type='productive'
        disabled={selectedSpeciesId === undefined}
      />
      {onCancel && <Button icon='close' onClick={onCancel} priority='ghost' size='small' type='passive' />}
    </Box>
  );
};

export default PlantingPlanSpeciesSection;
