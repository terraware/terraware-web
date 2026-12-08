import React, { type JSX, useCallback, useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router';

import { Box, useTheme } from '@mui/material';
import { skipToken } from '@reduxjs/toolkit/query';
import { Badge, Checkbox, EditableTableCellContext, EditableTableColumn } from '@terraware/web-components';

import { IndicatorClass, indicatorClassLabel } from 'src/components/AcceleratorReports/utils';
import EditableTable from 'src/components/common/EditableTable';
import { useFeatureEnabled } from 'src/features';
import useAcceleratorConsole from 'src/hooks/useAcceleratorConsole';
import { useLocalization, useOrganization, useUser } from 'src/providers';
import { useParticipantData } from 'src/providers/Participant/ParticipantContext';
import {
  useLazyGetAcceleratorReportYearsQuery,
  useLazyGetAutoCalculatedIndicatorTargetsQuery,
  useLazyGetCommonIndicatorTargetsQuery,
  useLazyGetProjectIndicatorTargetsQuery,
  useListAcceleratorReportConfigQuery,
  useUpdateAutoCalculatedIndicatorBaselineTargetMutation,
  useUpdateAutoCalculatedIndicatorTargetMutation,
  useUpdateCommonIndicatorBaselineTargetMutation,
  useUpdateCommonIndicatorTargetMutation,
  useUpdateProjectIndicatorBaselineTargetMutation,
  useUpdateProjectIndicatorTargetMutation,
} from 'src/queries/generated/acceleratorReports';
import {
  ProjectAutoCalculatedIndicatorPayload,
  useLazyListProjectAutoCalculatedIndicatorsQuery,
  useLazyListProjectCommonIndicatorsQuery,
  useLazyListProjectSpecificIndicatorsQuery,
} from 'src/queries/generated/indicators';
import { formatPrecision } from 'src/utils/numbers';
import useSnackbar from 'src/utils/useSnackbar';

type RowIndicator = {
  name: string;
  description?: string;
  type: string;
  component: string;
  id: number;
  indicatorType: 'projectIndicator' | 'commonIndicator' | 'autoCalculatedIndicator';
  baseline?: number;
  endOfProjectTarget?: number;
  indicatorSystemName?: string;
  classId?: IndicatorClass;
  notes?: string;
  precision: number;
  [key: string]: string | number | undefined;
};

const getIndicatorRowId = (row: RowIndicator) => `${row.indicatorType}:${row.indicatorSystemName ?? row.id}`;

export default function AcceleratorReportTargetsTable({
  reportingProjectId,
}: {
  reportingProjectId?: number;
}): JSX.Element {
  const { isAcceleratorRoute } = useAcceleratorConsole();
  const { currentAcceleratorProject } = useParticipantData();
  const pathParams = useParams<{ projectId: string }>();
  const projectId = isAcceleratorRoute
    ? Number(pathParams.projectId)
    : (reportingProjectId ?? currentAcceleratorProject?.id);

  return <ProjectTargetsTable key={projectId} projectId={projectId} />;
}

const ProjectTargetsTable = ({ projectId }: { projectId?: number }): JSX.Element => {
  const { isAllowed } = useUser();
  const { strings } = useLocalization();
  const { selectedOrganization } = useOrganization();
  const snackbar = useSnackbar();
  const targetPlanningEnabled = useFeatureEnabled('Year-by-Year Report Target Settings');
  const reportingUsabilityEnabled = useFeatureEnabled('Reporting Usability Improvements');
  const [showInactiveIndicators, setShowInactiveIndicators] = useState(false);
  const includeInactiveIndicators = !reportingUsabilityEnabled || showInactiveIndicators;
  const { currentData: reportConfigs } = useListAcceleratorReportConfigQuery(
    targetPlanningEnabled && projectId ? projectId : skipToken
  );
  const yearByYear = targetPlanningEnabled && reportConfigs?.configs[0]?.targetPlanningMethod === 'Year by Year';
  const currentYear = new Date().getUTCFullYear();

  const [getReportsYears, getReportsYearsResponse] = useLazyGetAcceleratorReportYearsQuery();
  const [listProjectIndicators, listProjectIndicatorsResponse] = useLazyListProjectSpecificIndicatorsQuery();
  const [listAutoCalculatedIndicators, listAutoCalculatedIndicatorsResponse] =
    useLazyListProjectAutoCalculatedIndicatorsQuery();
  const [listCommonIndicators, listCommonIndicatorsResponse] = useLazyListProjectCommonIndicatorsQuery();

  const [updateProjectIndicatorTarget] = useUpdateProjectIndicatorTargetMutation();
  const [updateCommonIndicatorTarget] = useUpdateCommonIndicatorTargetMutation();
  const [updateAutoCalculatedIndicatorTarget] = useUpdateAutoCalculatedIndicatorTargetMutation();
  const [updateProjectIndicatorBaselineTarget] = useUpdateProjectIndicatorBaselineTargetMutation();
  const [updateCommonIndicatorBaselineTarget] = useUpdateCommonIndicatorBaselineTargetMutation();
  const [updateAutoCalculatedIndicatorBaselineTarget] = useUpdateAutoCalculatedIndicatorBaselineTargetMutation();

  const [listProjectIndicatorTargets, listProjectIndicatorTargetsResponse] = useLazyGetProjectIndicatorTargetsQuery();
  const [listCommonIndicatorTargets, listCommonIndicatorTargetsResponse] = useLazyGetCommonIndicatorTargetsQuery();
  const [listAutoCalculatedIndicatorTargets, listAutoCalculatedIndicatorTargetsResponse] =
    useLazyGetAutoCalculatedIndicatorTargetsQuery();

  const isAllowedUpdateReportsTargets =
    listProjectIndicatorTargetsResponse.isSuccess &&
    listCommonIndicatorTargetsResponse.isSuccess &&
    listAutoCalculatedIndicatorTargetsResponse.isSuccess &&
    isAllowed('UPDATE_REPORTS_TARGETS', { organization: selectedOrganization });

  const years = getReportsYearsResponse.data?.years;

  const yearRange = useMemo(() => {
    if (yearByYear) {
      return [currentYear - 1, currentYear, currentYear + 1];
    }
    if (years) {
      const endYear = years.endYear;
      const startYear = years.startYear;
      return Array.from({ length: endYear - startYear + 1 }, (_, i) => startYear + i);
    } else {
      return [];
    }
  }, [currentYear, yearByYear, years]);

  const projectIndicators = useMemo(
    () => listProjectIndicatorsResponse.data?.indicators ?? [],
    [listProjectIndicatorsResponse.data?.indicators]
  );
  const autoCalculatedIndicators = useMemo(
    () => listAutoCalculatedIndicatorsResponse.data?.indicators ?? [],
    [listAutoCalculatedIndicatorsResponse.data?.indicators]
  );
  const commonIndicators = useMemo(
    () => listCommonIndicatorsResponse.data?.indicators ?? [],
    [listCommonIndicatorsResponse.data?.indicators]
  );

  const projectIndicatorTargets = useMemo(
    () => listProjectIndicatorTargetsResponse.data?.targets ?? [],
    [listProjectIndicatorTargetsResponse.data?.targets]
  );
  const commonIndicatorTargets = useMemo(
    () => listCommonIndicatorTargetsResponse.data?.targets ?? [],
    [listCommonIndicatorTargetsResponse.data?.targets]
  );
  const autoCalculatedIndicatorTargets = useMemo(
    () => listAutoCalculatedIndicatorTargetsResponse.data?.targets ?? [],
    [listAutoCalculatedIndicatorTargetsResponse.data?.targets]
  );

  const indicatorRows = useMemo((): RowIndicator[] => {
    const isVisible = ({ active }: { active: boolean }) => includeInactiveIndicators || active;
    const projectIndicatorRows = projectIndicators.filter(isVisible).map((ind): RowIndicator => {
      const targets = projectIndicatorTargets.find((t) => t.indicatorId === ind.id);
      const targetByYear: { [yearKey: string]: number | undefined } = {};
      targets?.yearlyTargets.forEach((yt) => {
        targetByYear[`year${yt.year}`] = yt.target;
      });
      return {
        name: ind.name,
        type: ind.level,
        component: ind.category,
        id: ind.id,
        description: ind.description,
        indicatorType: 'projectIndicator',
        baseline: targets?.baseline,
        endOfProjectTarget: targets?.endOfProjectTarget,
        classId: ind.classId,
        notes: ind.notes,
        precision: ind.precision,
        ...targetByYear,
      };
    });

    const commonIndicatorRows = commonIndicators.filter(isVisible).map((ind): RowIndicator => {
      const targets = commonIndicatorTargets.find((t) => t.indicatorId === ind.id);
      const targetByYear: { [yearKey: string]: number | undefined } = {};
      targets?.yearlyTargets.forEach((yt) => {
        targetByYear[`year${yt.year}`] = yt.target;
      });
      return {
        name: ind.name,
        type: ind.level,
        component: ind.category,
        id: ind.id,
        description: ind.description,
        indicatorType: 'commonIndicator',
        baseline: targets?.baseline,
        endOfProjectTarget: targets?.endOfProjectTarget,
        classId: ind.classId,
        notes: ind.notes,
        precision: ind.precision,
        ...targetByYear,
      };
    });

    const autoCalculatedIndicatorRows = autoCalculatedIndicators.filter(isVisible).map((ind): RowIndicator => {
      const targets = autoCalculatedIndicatorTargets.find((t) => t.indicatorId === ind.indicator);
      const targetByYear: { [yearKey: string]: number | undefined } = {};
      targets?.yearlyTargets.forEach((yt) => {
        targetByYear[`year${yt.year}`] = yt.target;
      });
      return {
        name: ind.name,
        type: ind.level,
        component: ind.category,
        id: -1,
        description: ind.description,
        indicatorType: 'autoCalculatedIndicator',
        indicatorSystemName: ind.indicator,
        baseline: targets?.baseline,
        endOfProjectTarget: targets?.endOfProjectTarget,
        classId: ind.classId,
        notes: ind.notes,
        precision: ind.precision,
        ...targetByYear,
      };
    });

    return [...projectIndicatorRows, ...commonIndicatorRows, ...autoCalculatedIndicatorRows];
  }, [
    autoCalculatedIndicatorTargets,
    autoCalculatedIndicators,
    commonIndicatorTargets,
    commonIndicators,
    includeInactiveIndicators,
    projectIndicatorTargets,
    projectIndicators,
  ]);

  useEffect(() => {
    if (projectId) {
      void getReportsYears(projectId, true);
      void listProjectIndicators(projectId, true);
      void listCommonIndicators(projectId, true);
      void listAutoCalculatedIndicators(projectId, true);
      void listProjectIndicatorTargets(projectId, true);
      void listCommonIndicatorTargets(projectId, true);
      void listAutoCalculatedIndicatorTargets(projectId, true);
    }
  }, [
    getReportsYears,
    listAutoCalculatedIndicatorTargets,
    listAutoCalculatedIndicators,
    listCommonIndicatorTargets,
    listCommonIndicators,
    listProjectIndicatorTargets,
    listProjectIndicators,
    projectId,
  ]);

  const onSaveYearTarget = useCallback(
    async (row: RowIndicator, value: any, year: number) => {
      if (!projectId) {
        return;
      }

      const newTarget = Number(value);
      if (isNaN(newTarget)) {
        snackbar.toastError();
        return;
      }

      try {
        switch (row.indicatorType) {
          case 'projectIndicator':
            await updateProjectIndicatorTarget({
              projectId,
              updateProjectIndicatorTargetRequestPayload: {
                indicatorId: row.id,
                target: newTarget,
                year,
              },
            }).unwrap();
            break;
          case 'commonIndicator':
            await updateCommonIndicatorTarget({
              projectId,
              updateCommonIndicatorTargetRequestPayload: {
                indicatorId: row.id,
                target: newTarget,
                year,
              },
            }).unwrap();
            break;
          case 'autoCalculatedIndicator':
            await updateAutoCalculatedIndicatorTarget({
              projectId,
              updateAutoCalculatedIndicatorTargetRequestPayload: {
                indicator: row.indicatorSystemName as ProjectAutoCalculatedIndicatorPayload['indicator'],
                target: newTarget,
                year,
              },
            }).unwrap();
            break;
        }
        snackbar.toastSuccess(strings.CHANGES_SAVED);
      } catch (error) {
        snackbar.toastError();
      }
    },
    [
      projectId,
      snackbar,
      strings,
      updateAutoCalculatedIndicatorTarget,
      updateCommonIndicatorTarget,
      updateProjectIndicatorTarget,
    ]
  );

  const onSaveBaseline = useCallback(
    async (row: RowIndicator, value: any) => {
      if (!projectId) {
        return;
      }

      const newBaseline = value === '' || value === null || value === undefined ? undefined : Number(value);
      if (newBaseline !== undefined && isNaN(newBaseline)) {
        snackbar.toastError();
        return;
      }

      try {
        switch (row.indicatorType) {
          case 'projectIndicator':
            await updateProjectIndicatorBaselineTarget({
              projectId,
              updateProjectIndicatorBaselineTargetRequestPayload: {
                indicatorId: row.id,
                baseline: newBaseline,
                endOfProjectTarget: row.endOfProjectTarget,
              },
            }).unwrap();
            break;
          case 'commonIndicator':
            await updateCommonIndicatorBaselineTarget({
              projectId,
              updateCommonIndicatorBaselineTargetRequestPayload: {
                indicatorId: row.id,
                baseline: newBaseline,
                endOfProjectTarget: row.endOfProjectTarget,
              },
            }).unwrap();
            break;
          case 'autoCalculatedIndicator':
            await updateAutoCalculatedIndicatorBaselineTarget({
              projectId,
              updateAutoCalculatedIndicatorBaselineTargetRequestPayload: {
                indicator: row.indicatorSystemName as ProjectAutoCalculatedIndicatorPayload['indicator'],
                baseline: newBaseline,
                endOfProjectTarget: row.endOfProjectTarget,
              },
            }).unwrap();
            break;
          default:
            return;
        }
        snackbar.toastSuccess(strings.CHANGES_SAVED);
      } catch (error) {
        snackbar.toastError();
      }
    },
    [
      projectId,
      snackbar,
      strings,
      updateAutoCalculatedIndicatorBaselineTarget,
      updateCommonIndicatorBaselineTarget,
      updateProjectIndicatorBaselineTarget,
    ]
  );

  const onSaveEndOfProjectTarget = useCallback(
    async (row: RowIndicator, value: any) => {
      if (!projectId) {
        return;
      }

      const newEndOfProjectTarget = value === '' || value === null || value === undefined ? undefined : Number(value);
      if (newEndOfProjectTarget !== undefined && isNaN(newEndOfProjectTarget)) {
        snackbar.toastError();
        return;
      }

      try {
        switch (row.indicatorType) {
          case 'projectIndicator':
            await updateProjectIndicatorBaselineTarget({
              projectId,
              updateProjectIndicatorBaselineTargetRequestPayload: {
                indicatorId: row.id,
                baseline: row.baseline,
                endOfProjectTarget: newEndOfProjectTarget,
              },
            }).unwrap();
            break;
          case 'commonIndicator':
            await updateCommonIndicatorBaselineTarget({
              projectId,
              updateCommonIndicatorBaselineTargetRequestPayload: {
                indicatorId: row.id,
                baseline: row.baseline,
                endOfProjectTarget: newEndOfProjectTarget,
              },
            }).unwrap();
            break;
          case 'autoCalculatedIndicator':
            await updateAutoCalculatedIndicatorBaselineTarget({
              projectId,
              updateAutoCalculatedIndicatorBaselineTargetRequestPayload: {
                indicator: row.indicatorSystemName as ProjectAutoCalculatedIndicatorPayload['indicator'],
                baseline: row.baseline,
                endOfProjectTarget: newEndOfProjectTarget,
              },
            }).unwrap();
            break;
          default:
            return;
        }
        snackbar.toastSuccess(strings.CHANGES_SAVED);
      } catch (error) {
        snackbar.toastError();
      }
    },
    [
      projectId,
      snackbar,
      strings,
      updateAutoCalculatedIndicatorBaselineTarget,
      updateCommonIndicatorBaselineTarget,
      updateProjectIndicatorBaselineTarget,
    ]
  );

  const theme = useTheme();

  const CategoryCell = useCallback(
    ({ cell }: EditableTableCellContext<RowIndicator>) => {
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

  const ClassIdCell = useCallback(
    ({ cell }: EditableTableCellContext<RowIndicator>) => (
      <>{indicatorClassLabel(cell.getValue() as IndicatorClass | undefined, strings)}</>
    ),
    [strings]
  );

  const NumericCell = useCallback(({ cell, row }: EditableTableCellContext<RowIndicator>) => {
    const raw = cell.getValue();
    if (raw === undefined || raw === null || raw === '') {
      return null;
    }
    const value = Number(raw);
    if (isNaN(value)) {
      return null;
    }
    const precision = row.original.precision ?? 0;
    return <>{formatPrecision(value, precision)}</>;
  }, []);

  const tableColumns = useMemo(() => {
    const baseColumns: EditableTableColumn<RowIndicator>[] = [
      {
        id: 'name',
        header: strings.INDICATOR_NAME,
        accessorKey: 'name',
        size: 300,
        enableEditing: false,
      },
      {
        id: 'baseline',
        header: strings.BASELINE,
        accessorKey: 'baseline',
        enableEditing: isAllowedUpdateReportsTargets,
        Cell: NumericCell,
        editConfig: {
          editVariant: 'text',
          onSave: (row: RowIndicator, value: any) => onSaveBaseline(row, value),
        },
      },
    ];

    const yearColumns: EditableTableColumn<RowIndicator>[] = yearRange.map((year) => ({
      id: `year${year}`,
      header:
        yearByYear && year === currentYear ? strings.formatString(strings.X_CURRENT, year).toString() : year.toString(),
      accessorKey: `year${year}` as keyof RowIndicator,
      enableEditing: isAllowedUpdateReportsTargets,
      Cell: NumericCell,
      editConfig: {
        editVariant: 'text',
        onSave: (row: RowIndicator, value: any) => onSaveYearTarget(row, value, year),
      },
    }));

    const lastColumns: EditableTableColumn<RowIndicator>[] = [
      {
        id: 'category',
        header: strings.CATEGORY,
        accessorKey: 'component' as keyof RowIndicator,
        enableEditing: false,
        Cell: CategoryCell,
      },
      {
        id: 'indicatorLevel',
        header: strings.INDICATOR_LEVEL,
        accessorKey: 'type' as keyof RowIndicator,
        enableEditing: false,
      },
      {
        id: 'cumulativeOrLevel',
        header: strings.IS_CUMULATIVE,
        accessorKey: 'classId' as keyof RowIndicator,
        enableEditing: false,
        Cell: ClassIdCell,
      },
      {
        id: 'notes',
        header: strings.NOTES,
        accessorKey: 'notes' as keyof RowIndicator,
        enableEditing: false,
      },
      {
        id: 'endOfProjectTarget',
        header: strings.END_OF_PROJECT_TARGET,
        accessorKey: 'endOfProjectTarget',
        enableEditing: isAllowedUpdateReportsTargets,
        Cell: NumericCell,
        editConfig: {
          editVariant: 'text',
          onSave: (row: RowIndicator, value: any) => onSaveEndOfProjectTarget(row, value),
        },
      },
    ];

    return [...baseColumns, ...yearColumns, ...(yearByYear ? [] : lastColumns)];
  }, [
    strings,
    yearRange,
    yearByYear,
    currentYear,
    isAllowedUpdateReportsTargets,
    onSaveYearTarget,
    onSaveBaseline,
    onSaveEndOfProjectTarget,
    CategoryCell,
    ClassIdCell,
    NumericCell,
  ]);

  const columnOrder = useMemo(() => tableColumns.map(({ id }) => id!), [tableColumns]);

  const targetsTable = (
    <EditableTable
      supportsV2
      clearAllFiltersLabel={strings.CLEAR_ALL_FILTERS}
      columns={tableColumns}
      data={indicatorRows}
      enableEditing={true}
      enableSorting={true}
      enableGlobalFilter={true}
      enableColumnFilters={true}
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
        getRowId: reportingUsabilityEnabled ? getIndicatorRowId : undefined,
        state: {
          columnOrder,
        },
        initialState: {
          columnPinning: {
            left: ['name'],
            right: yearByYear ? [] : ['endOfProjectTarget'],
          },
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
  );

  return (
    <>
      {reportingUsabilityEnabled && (
        <Box marginBottom={2}>
          <Checkbox
            id='showInactiveIndicators'
            label={strings.SHOW_INACTIVE_INDICATORS}
            name='showInactiveIndicators'
            onChange={setShowInactiveIndicators}
            value={showInactiveIndicators}
          />
        </Box>
      )}
      {targetsTable}
    </>
  );
};
