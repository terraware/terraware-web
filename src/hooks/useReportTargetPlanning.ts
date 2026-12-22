import { skipToken } from '@reduxjs/toolkit/query';

import { useFeatureEnabled } from 'src/features';
import { useListAcceleratorReportConfigQuery } from 'src/queries/generated/acceleratorReports';
import { ReportTargetPlanningMethod } from 'src/types/AcceleratorReport';

const useReportTargetPlanning = (projectId?: number, publishedMethod?: ReportTargetPlanningMethod) => {
  const enabled = useFeatureEnabled('Year-by-Year Report Target Settings');
  const { currentData, isFetching } = useListAcceleratorReportConfigQuery(
    enabled && projectId && publishedMethod === undefined ? projectId : skipToken
  );
  const method = enabled ? (publishedMethod ?? currentData?.configs[0]?.targetPlanningMethod) : 'End Date';

  return { isLoading: isFetching && !currentData, method };
};

export default useReportTargetPlanning;
