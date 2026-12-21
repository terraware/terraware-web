import { type JSX, useCallback, useMemo, useState } from 'react';

import { Box, Typography, useTheme } from '@mui/material';
import { TableColumnType, TableRowType } from '@terraware/web-components';

import Button from 'src/components/common/button/Button';
import Table from 'src/components/common/table';
import useAcceleratorConsole from 'src/hooks/useAcceleratorConsole';
import useNavigateTo from 'src/hooks/useNavigateTo';
import { useLocalization, useUser } from 'src/providers';
import { useSpeciesDeliverableSearch } from 'src/providers/Participant/useSpeciesDeliverableSearch';
import { useGetSpeciesForProjectQuery } from 'src/queries/generated/acceleratorProjectSpecies';
import defaultStrings from 'src/strings';
import { DeliverableWithOverdue } from 'src/types/Deliverables';

import AddSpeciesModal from './AddSpeciesModal';
import RejectSpeciesDialogProvider from './RejectSpeciesDialog';
import RemoveSpeciesDialog from './RemoveSpeciesDialog';
import TableCellRenderer from './TableCellRenderer';

const columns = (): TableColumnType[] => [
  { key: 'species_scientificName', name: defaultStrings.SCIENTIFIC_NAME, type: 'string' },
  { key: 'species_commonName', name: defaultStrings.COMMON_NAME, type: 'string' },
  { key: 'participantProjectSpecies_speciesNativeCategory', name: defaultStrings.NATIVE_NON_NATIVE, type: 'string' },
  { key: 'participantProjectSpecies_rationale', name: defaultStrings.RATIONALE, type: 'string' },
  { key: 'participantProjectSpecies_submissionStatus', name: defaultStrings.STATUS, type: 'string' },
];

const consoleUpdateColumns = (): TableColumnType[] => [
  ...columns(),
  { key: 'reject', name: '', type: 'string' },
  { key: 'approve', name: '', type: 'string' },
];

type SpeciesDeliverableTableProps = {
  deliverable: DeliverableWithOverdue;
};

const SpeciesDeliverableTable = ({ deliverable }: SpeciesDeliverableTableProps): JSX.Element => {
  const { activeLocale, strings } = useLocalization();
  const { isAllowed } = useUser();
  const theme = useTheme();
  const { isAcceleratorRoute } = useAcceleratorConsole();
  const { goToAcceleratorProjectSpecies } = useNavigateTo();
  const { hasActiveDeliverable, hasRecentDeliverable } = useSpeciesDeliverableSearch();

  const { currentData: speciesForProjectData } = useGetSpeciesForProjectQuery(deliverable.projectId);
  const acceleratorProjectSpecies = speciesForProjectData?.speciesForParticipantProjects;

  const [selectedRows, setSelectedRows] = useState<TableRowType[]>([]);
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [openedAddSpeciesModal, setOpenedAddSpeciesModal] = useState(false);

  const rows = useMemo(() => {
    return (acceleratorProjectSpecies ?? []).map((value) => ({
      ...value,
      species_scientificName: value.species.scientificName,
      species_commonName: value.species.commonName,
      participantProjectSpecies_speciesNativeCategory: value.participantProjectSpecies.speciesNativeCategory,
      participantProjectSpecies_rationale: value.participantProjectSpecies.rationale,
      participantProjectSpecies_submissionStatus: value.participantProjectSpecies.submissionStatus,
    }));
  }, [acceleratorProjectSpecies]);

  const isAllowedUpdateDeliverable = isAllowed('UPDATE_DELIVERABLE');

  const onCloseRemoveSpecies = useCallback(() => setShowConfirmDialog(false), []);

  const onAcceleratorSpeciesClick = useCallback(
    (row: any) => {
      goToAcceleratorProjectSpecies(deliverable.id, row.project.id, row.participantProjectSpecies.id);
    },
    [deliverable.id, goToAcceleratorProjectSpecies]
  );

  const closeAddSpeciesModal = useCallback(() => setOpenedAddSpeciesModal(false), []);

  return (
    <>
      {activeLocale && (
        <>
          <RemoveSpeciesDialog
            onClose={onCloseRemoveSpecies}
            open={showConfirmDialog}
            speciesToRemove={selectedRows.map((row) => row.participantProjectSpecies.id)}
          />

          {openedAddSpeciesModal && (
            <AddSpeciesModal
              onClose={closeAddSpeciesModal}
              acceleratorProjectSpecies={acceleratorProjectSpecies ?? []}
              projectId={deliverable.projectId}
              hasActiveDeliverable={hasActiveDeliverable}
              hasRecentDeliverable={hasRecentDeliverable}
            />
          )}

          <Box
            sx={{
              alignItems: 'center',
              display: 'flex',
              flexDirection: 'row',
              justifyContent: 'space-between',
              marginBottom: theme.spacing(2),
              width: '100%',
            }}
          >
            <Typography
              sx={{
                fontSize: '20px',
                fontWeight: 600,
                lineHeight: '28px',
              }}
            >
              {strings.SPECIES}
            </Typography>

            {!isAcceleratorRoute && (
              <Button
                icon='plus'
                id='add-species-to-project'
                label={strings.ADD_SPECIES_TO_PROJECT}
                onClick={() => setOpenedAddSpeciesModal(true)}
                priority='secondary'
                size='medium'
              />
            )}
          </Box>

          <RejectSpeciesDialogProvider>
            <Table
              columns={isAcceleratorRoute && isAllowedUpdateDeliverable ? consoleUpdateColumns : columns}
              emptyTableMessage={strings.THERE_ARE_NO_SPECIES_ADDED_TO_THIS_PROJET_YET}
              id='species-deliverable-table'
              orderBy='speciesScientificName'
              Renderer={TableCellRenderer}
              rows={rows}
              selectedRows={selectedRows}
              setSelectedRows={setSelectedRows}
              showCheckbox={!isAcceleratorRoute}
              showTopBar={true}
              topBarButtons={[
                {
                  buttonText: strings.REMOVE,
                  buttonType: 'destructive',
                  onButtonClick: () => setShowConfirmDialog(true),
                  icon: 'iconTrashCan',
                },
              ]}
              isClickable={() => false}
              onSelect={onAcceleratorSpeciesClick}
            />
          </RejectSpeciesDialogProvider>
        </>
      )}
    </>
  );
};

export default SpeciesDeliverableTable;
