import { useListAcceleratorReportConfigQuery } from 'src/queries/generated/acceleratorReports';

const useReportConfigStatus = (projectId: number) => {
  const { currentData, isFetching } = useListAcceleratorReportConfigQuery(projectId);
  return {
    needsSetup: currentData?.configs.length === 0,
    loadingConfig: isFetching && !currentData,
  };
};

export default useReportConfigStatus;
