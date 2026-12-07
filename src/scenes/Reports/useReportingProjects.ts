import { useMemo } from 'react';

import { useFeatureEnabled } from 'src/features';
import { useProjects } from 'src/hooks/useProjects';
import { useOrganization } from 'src/providers';
import { AcceleratorReportStatus } from 'src/types/AcceleratorReport';
import { Project } from 'src/types/Project';

export const isReportingPartner = (phase: Project['phase']) =>
  !!phase && phase !== 'Pre-Screen' && phase !== 'Application';

export const canEditReport = (status: AcceleratorReportStatus | undefined, nonPartner: boolean) =>
  status === 'Not Submitted' || status === 'Needs Update' || (nonPartner && status === 'Submitted');

export const useReportingProjects = () => {
  const { selectedOrganization } = useOrganization();
  const { availableProjects } = useProjects();
  const isNonPartnerReportsEnabled = useFeatureEnabled('Non-Partner Reports');
  const canReportAsNonPartner =
    isNonPartnerReportsEnabled && (selectedOrganization?.role === 'Owner' || selectedOrganization?.role === 'Admin');

  const projects = useMemo(
    () => availableProjects?.filter((project) => project.organizationId === selectedOrganization?.id),
    [availableProjects, selectedOrganization?.id]
  );
  const partnerProjects = useMemo(() => projects?.filter((project) => isReportingPartner(project.phase)), [projects]);

  return {
    canReportAsNonPartner,
    hasPartnerProjects: !!partnerProjects?.length,
    isNonPartnerReportsEnabled,
    projects: canReportAsNonPartner ? projects : partnerProjects,
  };
};
