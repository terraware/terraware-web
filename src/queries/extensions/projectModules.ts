import { api } from '../generated/projectModules';
import { QueryTagTypes } from '../tags';

const projectModulesTag = (projectId: number) => ({
  type: QueryTagTypes.ProjectModules,
  id: `project:${projectId}`,
});

const projectModuleTag = ({ projectId, moduleId }: { projectId: number; moduleId: number }) => ({
  type: QueryTagTypes.ProjectModules,
  id: `${projectId}:${moduleId}`,
});

const moduleWriteTags = (projectId: number) => [
  projectModulesTag(projectId),
  { type: QueryTagTypes.ProjectModules, id: 'LIST' },
  { type: QueryTagTypes.OrganizationFeatures },
];

api.enhanceEndpoints({
  endpoints: {
    listProjectModules: {
      providesTags: (_result, _error, projectId) => [projectModulesTag(projectId)],
    },
    getProjectModule: {
      providesTags: (_result, _error, arg) => [projectModuleTag(arg)],
    },
    deleteProjectModule: {
      invalidatesTags: (_result, _error, { projectId }) => moduleWriteTags(projectId),
    },
    updateProjectModule: {
      invalidatesTags: (_result, _error, arg) => [projectModuleTag(arg), ...moduleWriteTags(arg.projectId)],
    },
  },
});
