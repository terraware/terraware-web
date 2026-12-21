import { type JSX, type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router';

import { Box, Grid, Typography, useTheme } from '@mui/material';
import {
  Badge,
  Button,
  Checkbox,
  EditableTableCellContext,
  EditableTableColumn,
  IconTooltip,
  Textfield,
} from '@terraware/web-components';
import { useDeviceInfo } from '@terraware/web-components/utils';

import { useAutoCalculatedIndicatorDefinition } from 'src/components/AcceleratorReports/autoCalculatedIndicatorDefinitions';
import { IndicatorClass, indicatorClassLabel } from 'src/components/AcceleratorReports/utils';
import Card from 'src/components/common/Card';
import EditableTable from 'src/components/common/EditableTable';
import Link from 'src/components/common/Link';
import { APP_PATHS } from 'src/constants';
import { useFeatureEnabled } from 'src/features';
import useBoolean from 'src/hooks/useBoolean';
import { useTrackEvent } from 'src/hooks/useTrackEvent';
import { MIXPANEL_EVENTS } from 'src/mixpanelEvents';
import { useLocalization, useUser } from 'src/providers';
import { useListAcceleratorReportConfigQuery } from 'src/queries/generated/acceleratorReports';
import {
  ExistingCommonIndicatorPayload,
  ExistingProjectIndicatorPayload,
  ProjectAutoCalculatedIndicatorPayload,
  useListProjectAutoCalculatedIndicatorsQuery,
  useListProjectCommonIndicatorsQuery,
  useListProjectSpecificIndicatorsQuery,
} from 'src/queries/generated/indicators';
import { useGetProjectQuery } from 'src/queries/generated/projects';
import { useLazyListRequestTypesQuery } from 'src/queries/generated/support';
import { isReportingPartner } from 'src/scenes/Reports/useReportingProjects';
import { getSupportRequestSubpath } from 'src/types/Support';

import { useAcceleratorProjectData } from '../AcceleratorProjectContext';
import AddIndicatorModal from './AddIndicatorModal';
import EditAutoCalculatedIndicatorModal from './EditAutoCalculatedIndicatorModal';
import EditCommonIndicatorModal from './EditCommonIndicatorModal';
import EditProjectIndicatorModal from './EditProjectIndicatorModal';
import EditSettings from './EditSettings';
import { useReportEventContext } from './reportAnalytics';

type IndicatorRow = {
  id: string;
  name: string;
  unit?: string;
  description?: string;
  isCommon: boolean;
  reference?: string;
  category: string;
  classId?: IndicatorClass;
  level: string;
  active: boolean;
  isPublishable: boolean;
  primaryDataSource?: string;
  frequencyOfReporting?: string;
  tfOwnerReviewer?: string;
  notes?: string;
  indicatorType: 'project' | 'common' | 'autoCalculated';
  originalProjectIndicator?: ExistingProjectIndicatorPayload;
  originalCommonIndicator?: ExistingCommonIndicatorPayload;
  originalAutoCalculatedIndicator?: ProjectAutoCalculatedIndicatorPayload;
};

type SortableRow = { getValue: (columnId: string) => unknown };

/** Ref IDs are optional per project; rows without one sort after the rest. */
const refIdSortingFn = (rowA: SortableRow, rowB: SortableRow, columnId: string) => {
  const a = rowA.getValue(columnId) as string | undefined;
  const b = rowB.getValue(columnId) as string | undefined;
  if (!a || !b) {
    return a ? -1 : b ? 1 : 0;
  }
  return a.localeCompare(b);
};

type ReportsSettingsProps = {
  dateOnly?: boolean;
  header?: ReactNode;
  participantProjectId?: number;
};

export default function ReportsSettings({
  dateOnly: participantDateOnly,
  header,
  participantProjectId,
}: ReportsSettingsProps): JSX.Element {
  const { isMobile } = useDeviceInfo();
  const { strings } = useLocalization();
  const targetPlanningEnabled = useFeatureEnabled('Year-by-Year Report Target Settings');
  const theme = useTheme();
  const pathParams = useParams<{ projectId: string }>();
  const { project, acceleratorProject } = useAcceleratorProjectData();
  const dateOnly =
    participantDateOnly ??
    (!!(project || acceleratorProject) && !isReportingPartner(project?.phase ?? acceleratorProject?.phase));
  const nonPartnerReportsEnabled = useFeatureEnabled('Non-Partner Reports');
  const hidePartnerFields = nonPartnerReportsEnabled && dateOnly;
  const isParticipant = participantProjectId !== undefined;
  const usabilityImprovements = useFeatureEnabled('Reporting Usability Improvements');
  const [listRequestTypes, listRequestTypesResponse] = useLazyListRequestTypesQuery();

  // what a deployment's support desk accepts decides whether there is a form to send anyone to
  useEffect(() => {
    if (isParticipant && usabilityImprovements) {
      void listRequestTypes();
    }
  }, [isParticipant, listRequestTypes, usabilityImprovements]);

  const canAskForIndicators =
    isParticipant &&
    usabilityImprovements &&
    (listRequestTypesResponse.currentData?.types ?? []).includes('Feature Request');
  const projectId = participantProjectId ?? Number(pathParams.projectId);
  const trackEvent = useTrackEvent();
  const analytics = useReportEventContext(projectId, isParticipant);
  const { currentData: requestProject } = useGetProjectQuery(projectId, { skip: !canAskForIndicators });
  const viewedProject = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (analytics.org_id !== undefined && viewedProject.current !== projectId) {
      viewedProject.current = projectId;
      trackEvent(MIXPANEL_EVENTS.INDICATORS_TAB_VIEWED, analytics);
    }
  }, [analytics, projectId, trackEvent]);

  const [editSettingsOpened, , openEditSettings, closeEditSettings] = useBoolean(false);
  const [selectedProjectIndicator, setSelectedProjectIndicator] = useState<ExistingProjectIndicatorPayload>();
  const [selectedCommonIndicator, setSelectedCommonIndicator] = useState<ExistingCommonIndicatorPayload>();
  const [selectedAutoCalculatedIndicator, setSelectedAutoCalculatedIndicator] =
    useState<ProjectAutoCalculatedIndicatorPayload>();
  const [editProjectIndicatorModalOpened, , openEditProjectIndicatorModal, closeEditProjectIndicatorModal] =
    useBoolean(false);
  const [editCommonIndicatorModalOpened, , openEditCommonIndicatorModal, closeEditCommonIndicatorModal] =
    useBoolean(false);
  const [
    editAutoCalculatedIndicatorModalOpened,
    ,
    openEditAutoCalculatedIndicatorModal,
    closeEditAutoCalculatedIndicatorModal,
  ] = useBoolean(false);
  const [addIndicatorModalOpened, , openAddIndicatorModal, closeAddIndicatorModal] = useBoolean(false);
  const { isAllowed } = useUser();
  const canEdit = isParticipant || isAllowed('UPDATE_REPORTS_SETTINGS');

  const listProjectReportConfigResponse = useListAcceleratorReportConfigQuery(projectId);
  const projectReportConfig = useMemo(
    () => listProjectReportConfigResponse.currentData?.configs?.[0],
    [listProjectReportConfigResponse.currentData?.configs]
  );
  const canEditSettings = canEdit && !!listProjectReportConfigResponse.currentData;

  const { currentData: projectIndicatorsResponse } = useListProjectSpecificIndicatorsQuery(projectId);
  const projectIndicators = useMemo(
    () => projectIndicatorsResponse?.indicators ?? [],
    [projectIndicatorsResponse?.indicators]
  );

  const { currentData: autoCalculatedIndicatorsResponse } = useListProjectAutoCalculatedIndicatorsQuery(projectId);
  const autoCalculatedIndicators = useMemo(
    () => autoCalculatedIndicatorsResponse?.indicators ?? [],
    [autoCalculatedIndicatorsResponse?.indicators]
  );

  const { currentData: commonIndicatorsResponse } = useListProjectCommonIndicatorsQuery(projectId);
  const commonIndicators = useMemo(
    () => commonIndicatorsResponse?.indicators ?? [],
    [commonIndicatorsResponse?.indicators]
  );

  const gridSize = isMobile ? 12 : canEditSettings ? 3 : 4;

  const gridStyle = {
    borderBottom: `1px solid ${theme.palette.TwClrBrdrTertiary}`,
    marginBottom: theme.spacing(2),
    paddingBottom: theme.spacing(4),
  };

  const data: Record<string, any>[] = useMemo(() => {
    return [
      { label: strings.START_DATE, value: projectReportConfig?.reportingStartDate },
      { label: strings.END_DATE, value: projectReportConfig?.reportingEndDate ?? undefined },
    ];
  }, [projectReportConfig, strings]);

  const editSettingsButton = canEditSettings && (
    <Button icon='iconEdit' onClick={openEditSettings} priority='secondary' label={strings.EDIT_SETTINGS} />
  );

  const autoCalculatedDefinition = useAutoCalculatedIndicatorDefinition();

  const allIndicatorRows = useMemo((): IndicatorRow[] => {
    const projectRows: IndicatorRow[] = projectIndicators.map((ind) => ({
      id: `project-${ind.id}`,
      name: ind.name,
      unit: ind.unit,
      description: ind.description,
      isCommon: false,
      reference: ind.refId,
      category: ind.category,
      classId: ind.classId,
      level: ind.level,
      active: ind.active,
      isPublishable: ind.isPublishable,
      primaryDataSource: ind.primaryDataSource,
      frequencyOfReporting: ind.frequency,
      tfOwnerReviewer: ind.tfOwner,
      notes: ind.notes,
      indicatorType: 'project',
      originalProjectIndicator: ind,
    }));

    const commonRows: IndicatorRow[] = commonIndicators.map((ind: ExistingCommonIndicatorPayload) => ({
      id: `common-${ind.id}`,
      name: ind.name,
      unit: ind.unit,
      description: ind.description,
      isCommon: true,
      reference: ind.refId,
      category: ind.category,
      classId: ind.classId,
      level: ind.level,
      active: ind.active,
      isPublishable: ind.isPublishable,
      primaryDataSource: ind.primaryDataSource,
      frequencyOfReporting: ind.frequency,
      tfOwnerReviewer: ind.tfOwner,
      notes: ind.notes,
      indicatorType: 'common',
      originalCommonIndicator: ind,
    }));

    const autoRows: IndicatorRow[] = autoCalculatedIndicators.map((ind: ProjectAutoCalculatedIndicatorPayload) => ({
      id: `auto-${ind.indicator}`,
      name: ind.name,
      unit: ind.unit,
      description: autoCalculatedDefinition(ind.indicator, ind.description),
      isCommon: true,
      reference: ind.refId,
      category: ind.category,
      classId: ind.classId,
      level: ind.level,
      active: ind.active,
      isPublishable: ind.isPublishable,
      primaryDataSource: ind.primaryDataSource ?? strings.TW_DATA,
      frequencyOfReporting: ind.frequency,
      tfOwnerReviewer: ind.tfOwner,
      notes: ind.notes,
      indicatorType: 'autoCalculated',
      originalAutoCalculatedIndicator: ind,
    }));

    return [...autoRows, ...commonRows, ...projectRows];
  }, [projectIndicators, commonIndicators, autoCalculatedIndicators, autoCalculatedDefinition, strings.TW_DATA]);

  const canHideInactiveIndicators = useFeatureEnabled('Reporting Usability Improvements');

  const [showInactiveIndicators, setShowInactiveIndicators] = useState(true);

  const hasInactiveIndicators = useMemo(() => allIndicatorRows.some((row) => !row.active), [allIndicatorRows]);

  const indicatorRows = useMemo(
    () =>
      showInactiveIndicators || !canHideInactiveIndicators
        ? allIndicatorRows
        : allIndicatorRows.filter((row) => row.active),
    [allIndicatorRows, canHideInactiveIndicators, showInactiveIndicators]
  );

  const onClickIndicatorRow = useCallback(
    (row: IndicatorRow) => {
      if (row.originalProjectIndicator) {
        setSelectedProjectIndicator(row.originalProjectIndicator);
        openEditProjectIndicatorModal();
      } else if (row.originalCommonIndicator) {
        setSelectedCommonIndicator(row.originalCommonIndicator);
        openEditCommonIndicatorModal();
      } else if (row.originalAutoCalculatedIndicator) {
        setSelectedAutoCalculatedIndicator(row.originalAutoCalculatedIndicator);
        openEditAutoCalculatedIndicatorModal();
      }
    },
    [openEditProjectIndicatorModal, openEditCommonIndicatorModal, openEditAutoCalculatedIndicatorModal]
  );

  const NameCell = useCallback(
    ({ row: { original: row } }: EditableTableCellContext<IndicatorRow>) => {
      if (canEdit) {
        return (
          <Link fontSize='16px' onClick={() => onClickIndicatorRow(row)} style={{ textAlign: 'left' }}>
            {row.name}
          </Link>
        );
      }
      return <span>{row.name}</span>;
    },
    [canEdit, onClickIndicatorRow]
  );

  const CategoryCell = useCallback(
    ({ cell }: EditableTableCellContext<IndicatorRow>) => {
      const category = cell.getValue() as string;
      const isGreen = category === 'Biodiversity' || category === 'Climate' || category === 'Project Objectives';
      return (
        <Badge
          label={category}
          backgroundColor={isGreen ? theme.palette.TwClrBgSuccessTertiary : theme.palette.TwClrBgWarningTertiary}
          borderColor={isGreen ? theme.palette.TwClrBrdrSuccess : theme.palette.TwClrBrdrWarning}
          labelColor={isGreen ? theme.palette.TwClrTxtSuccess : theme.palette.TwClrTxtWarning}
        />
      );
    },
    [theme]
  );

  const CommonCell = useCallback(
    ({ cell }: EditableTableCellContext<IndicatorRow>) => {
      const isCommon = Boolean(cell.getValue());
      if (isCommon) {
        return (
          <Badge
            label={strings.COMMON}
            backgroundColor={theme.palette.TwClrBgSuccessTertiary}
            borderColor={theme.palette.TwClrBrdrSuccess}
            labelColor={theme.palette.TwClrTxtSuccess}
          />
        );
      }
      return (
        <Badge
          label={strings.PROJECT}
          backgroundColor={theme.palette.TwClrBgWarningTertiary}
          borderColor={theme.palette.TwClrBrdrWarning}
          labelColor={theme.palette.TwClrTxtWarning}
        />
      );
    },
    [theme, strings.COMMON, strings.PROJECT]
  );

  const PrimaryDataSourceCell = useCallback(
    ({ cell }: EditableTableCellContext<IndicatorRow>) => {
      const value = cell.getValue() as string;
      if (value === strings.TW_DATA) {
        return (
          <Badge
            label={value}
            backgroundColor={theme.palette.TwClrBgSuccessTertiary}
            borderColor={theme.palette.TwClrBrdrSuccess}
            labelColor={theme.palette.TwClrTxtSuccess}
          />
        );
      }
      return <span>{value ?? ''}</span>;
    },
    [theme, strings.TW_DATA]
  );

  const ClassIdCell = useCallback(
    ({ cell }: EditableTableCellContext<IndicatorRow>) => {
      return <>{indicatorClassLabel(cell.getValue() as IndicatorClass, strings)}</>;
    },
    [strings]
  );

  const ReferenceCell = useCallback(({ cell }: EditableTableCellContext<IndicatorRow>) => {
    return <>{(cell.getValue() as string | undefined) || '-'}</>;
  }, []);

  const BooleanCell = useCallback(
    ({ cell }: EditableTableCellContext<IndicatorRow>) => {
      const isActive = Boolean(cell.getValue());
      return <>{isActive ? strings.YES : strings.NO}</>;
    },
    [strings]
  );

  const indicatorColumns = useMemo(
    (): EditableTableColumn<IndicatorRow>[] => [
      {
        id: 'name',
        header: strings.INDICATOR_NAME,
        accessorKey: 'name',
        enableEditing: false,
        size: 240,
        Cell: NameCell,
      },
      {
        id: 'unit',
        header: strings.UNIT,
        accessorKey: 'unit',
        enableEditing: false,
        size: 100,
      },
      {
        id: 'description',
        header: strings.DEFINITION,
        accessorKey: 'description',
        enableEditing: false,
        size: 220,
      },
      {
        id: 'isCommon',
        header: strings.COMMON_QUESTION,
        accessorKey: 'isCommon',
        enableEditing: false,
        size: 120,
        Cell: CommonCell,
      },
      {
        id: 'reference',
        header: strings.REF_ID,
        accessorKey: 'reference',
        enableEditing: false,
        size: 100,
        Cell: ReferenceCell,
        sortingFn: refIdSortingFn,
      },
      {
        id: 'category',
        header: strings.CATEGORY,
        accessorKey: 'category',
        enableEditing: false,
        size: 140,
        Cell: CategoryCell,
      },
      {
        id: 'classId',
        header: strings.IS_CUMULATIVE,
        accessorKey: 'classId',
        enableEditing: false,
        size: 160,
        Cell: ClassIdCell,
      },
      {
        id: 'level',
        header: strings.INDICATOR_LEVEL,
        accessorKey: 'level',
        enableEditing: false,
        size: 140,
      },
      {
        id: 'active',
        header: strings.ACTIVE,
        accessorKey: 'active',
        enableEditing: false,
        size: 120,
        Cell: BooleanCell,
      },
      {
        id: 'isPublishable',
        header: strings.PUBLISH_TO_FUNDER_PORTAL,
        accessorKey: 'isPublishable',
        enableEditing: false,
        size: 180,
        Cell: BooleanCell,
      },
      {
        id: 'primaryDataSource',
        header: strings.PRIMARY_DATA_SOURCE,
        accessorKey: 'primaryDataSource',
        enableEditing: false,
        size: 180,
        Cell: PrimaryDataSourceCell,
      },
      {
        id: 'frequencyOfReporting',
        header: strings.FREQUENCY_OF_REPORTING,
        accessorKey: 'frequencyOfReporting',
        enableEditing: false,
        size: 180,
      },
      {
        id: 'tfOwnerReviewer',
        header: strings.TF_OWNER_REVIEWER,
        accessorKey: 'tfOwnerReviewer',
        enableEditing: false,
        size: 180,
      },
      {
        id: 'notes',
        header: strings.NOTES,
        accessorKey: 'notes',
        enableEditing: false,
        size: 200,
      },
    ],
    [strings, NameCell, CommonCell, CategoryCell, ReferenceCell, PrimaryDataSourceCell, BooleanCell, ClassIdCell]
  );
  const visibleIndicatorColumns = useMemo(
    () =>
      indicatorColumns.filter(
        ({ id }) =>
          !(isParticipant && id === 'tfOwnerReviewer') &&
          !(
            hidePartnerFields &&
            ['category', 'level', 'isPublishable', 'frequencyOfReporting'].some((field) => field === id)
          )
      ),
    [hidePartnerFields, indicatorColumns, isParticipant]
  );

  return (
    <>
      {canEditSettings && editSettingsOpened && (
        <EditSettings
          analytics={analytics}
          config={projectReportConfig}
          dateOnly={dateOnly}
          onClose={closeEditSettings}
          partnerStatus={
            isParticipant || project || acceleratorProject ? (dateOnly ? 'non_partner' : 'partner') : undefined
          }
          projectId={projectId}
        />
      )}
      {canEdit && editProjectIndicatorModalOpened && selectedProjectIndicator && (
        <EditProjectIndicatorModal
          hidePartnerFields={hidePartnerFields}
          onClose={closeEditProjectIndicatorModal}
          projectIndicator={selectedProjectIndicator}
          participantProjectId={participantProjectId}
        />
      )}
      {canEdit && editCommonIndicatorModalOpened && selectedCommonIndicator && (
        <EditCommonIndicatorModal
          hidePartnerFields={hidePartnerFields}
          onClose={closeEditCommonIndicatorModal}
          commonIndicator={selectedCommonIndicator}
          participantProjectId={participantProjectId}
        />
      )}
      {canEdit && addIndicatorModalOpened && (
        <AddIndicatorModal
          hidePartnerFields={hidePartnerFields}
          onClose={closeAddIndicatorModal}
          participantProjectId={participantProjectId}
        />
      )}
      {canEdit && editAutoCalculatedIndicatorModalOpened && selectedAutoCalculatedIndicator && (
        <EditAutoCalculatedIndicatorModal
          hidePartnerFields={hidePartnerFields}
          onClose={closeEditAutoCalculatedIndicatorModal}
          autoCalculatedIndicator={selectedAutoCalculatedIndicator}
          participantProjectId={participantProjectId}
        />
      )}
      <Card style={{ display: 'flex', flexDirection: 'column' }}>
        {header && (
          <Box
            sx={{
              alignItems: 'center',
              display: 'flex',
              justifyContent: 'space-between',
              marginBottom: theme.spacing(2),
              minHeight: '42px',
            }}
          >
            {header}
          </Box>
        )}
        {!isParticipant || !listProjectReportConfigResponse.isError ? (
          <Grid container spacing={2} sx={gridStyle}>
            {data.map((datum, index) => (
              <Grid
                key={index}
                size={gridSize}
                sx={{
                  marginTop: 2,
                }}
              >
                <Textfield
                  id={`plot-observation-${index}`}
                  label={datum.label}
                  value={datum.value}
                  type={datum.text ? 'textarea' : 'text'}
                  preserveNewlines={true}
                  display={true}
                />
              </Grid>
            ))}
            {!dateOnly && (
              <Grid
                size={gridSize}
                sx={{
                  marginTop: 2,
                }}
              >
                <Box sx={{ overflowWrap: 'anywhere' }}>
                  <Typography
                    color={theme.palette.TwClrTxtSecondary}
                    sx={{
                      fontSize: '14px',
                      paddingBottom: '12px',
                      lineHeight: '20px',
                    }}
                  >
                    {strings.LOG_FRAME_AND_ME_PLAN_URL}
                  </Typography>
                  <Link to={projectReportConfig?.logframeUrl} target='_blank' fontSize={'16px'}>
                    {projectReportConfig?.logframeUrl}
                  </Link>
                </Box>
              </Grid>
            )}
            {editSettingsButton && (
              <Grid
                offset={!isMobile && dateOnly ? gridSize : 0}
                size={gridSize}
                sx={{
                  marginTop: 2,
                  textAlign: 'right',
                }}
              >
                {editSettingsButton}
              </Grid>
            )}
            {targetPlanningEnabled && projectReportConfig && (
              <Grid
                size={12}
                sx={{
                  marginTop: 2,
                }}
              >
                <Box
                  sx={{
                    alignItems: 'center',
                    display: 'flex',
                    gap: 0.5,
                    paddingBottom: 1.5,
                  }}
                >
                  <Typography
                    color={theme.palette.TwClrTxtSecondary}
                    sx={{
                      fontSize: '14px',
                    }}
                  >
                    {strings.TARGET_PLANNING_METHOD}
                  </Typography>
                  <IconTooltip title={strings.TARGET_PLANNING_METHOD_TOOLTIP} />
                </Box>
                <Typography>
                  {
                    {
                      'End Date': strings.PLAN_TO_AN_END_DATE,
                      'Year by Year': strings.PLAN_YEAR_BY_YEAR,
                    }[projectReportConfig.targetPlanningMethod]
                  }
                </Typography>
              </Grid>
            )}
          </Grid>
        ) : (
          <Typography sx={gridStyle}>{strings.NOT_AVAILABLE}</Typography>
        )}
        {isParticipant && (
          <Typography component='h2' variant='h5'>
            {strings.INDICATORS}
          </Typography>
        )}
        {canEdit && (
          <Box
            sx={{
              display: 'flex',
              justifyContent: 'flex-end',
              marginBottom: theme.spacing(2),
            }}
          >
            <Button icon='plus' label={strings.ADD_INDICATOR} onClick={openAddIndicatorModal} priority='secondary' />
          </Box>
        )}
        {canHideInactiveIndicators && hasInactiveIndicators && (
          <Box
            sx={{
              marginBottom: theme.spacing(2),
            }}
          >
            <Checkbox
              id='showInactiveIndicators'
              label={strings.SHOW_INACTIVE_INDICATORS}
              name='showInactiveIndicators'
              onChange={setShowInactiveIndicators}
              value={showInactiveIndicators}
            />
          </Box>
        )}
        <EditableTable
          clearAllFiltersLabel={strings.CLEAR_ALL_FILTERS}
          columns={visibleIndicatorColumns}
          data={indicatorRows}
          enableEditing={false}
          enableSorting={true}
          enableGlobalFilter={true}
          enableColumnFilters={false}
          enablePagination={false}
          enableColumnPinning={true}
          enableTopToolbar={false}
          initialSorting={[{ id: 'name', desc: false }]}
          enableColumnActions={false}
          enableHiding={false}
          enableColumnDragging={false}
          enableColumnOrdering={false}
          containerProps={{
            sx: { maxHeight: 'none', overflowX: 'auto' },
          }}
          tableOptions={{
            initialState: {
              columnPinning: { left: ['name'] },
            },
          }}
          sx={{
            padding: 0,
            width: '100%',
            maxWidth: '100%',
            '& .MuiPaper-root': {
              width: '100%',
              maxWidth: '100%',
              borderRadius: '24px',
              paddingTop: '12px',
            },
            '& .MuiTableContainer-root': {
              maxWidth: '100%',
              overflowX: 'auto',
            },
          }}
        />
        {/* whoever has just looked for an indicator and not found it is the one who can ask for it */}
        {canAskForIndicators && (
          <Box
            sx={{
              display: 'flex',
              justifyContent: 'flex-end',
              marginTop: theme.spacing(2),
            }}
          >
            <Link
              target='_blank'
              onClick={() =>
                trackEvent(MIXPANEL_EVENTS.AUTO_CALCULATED_INDICATOR_REQUEST_CLICKED, {
                  project_id: analytics.project_id,
                  org_id: analytics.org_id,
                  user_id: analytics.user_id,
                  user_role: analytics.user_role,
                  partner_status: requestProject?.project
                    ? isReportingPartner(requestProject.project.phase)
                      ? 'partner'
                      : 'non_partner'
                    : undefined,
                })
              }
              to={APP_PATHS.HELP_SUPPORT_FORM.replace(':requestType', getSupportRequestSubpath('Feature Request'))}
            >
              {strings.REQUEST_A_NEW_AUTO_CALCULATED_INDICATOR}
            </Link>
          </Box>
        )}
      </Card>
    </>
  );
}
