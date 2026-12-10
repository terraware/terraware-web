import { skipToken } from '@reduxjs/toolkit/query';

import { useFeatureEnabled } from 'src/features';
import {
  ReportTargetPlanningMethod,
  useListAcceleratorReportConfigQuery,
} from 'src/queries/generated/acceleratorReports';

const useReportTargetPlanning = (projectId?: number, publishedMethod?: ReportTargetPlanningMethod) => {
  const enabled = useFeatureEnabled('Year-by-Year Report Target Settings');
  const { currentData, isLoading } = useListAcceleratorReportConfigQuery(enabled && projectId ? projectId : skipToken);
  const yearByYear = enabled && (publishedMethod ?? currentData?.configs[0]?.targetPlanningMethod) === 'Year by Year';

  return { isLoading, yearByYear };
};

export default useReportTargetPlanning;
