import { createContext, useContext } from 'react';

import { ProjectModule } from 'src/types/Module';
import { Project } from 'src/types/Project';

export type ParticipantData = {
  allAcceleratorProjects: Project[];
  currentAcceleratorProject?: Project;
  isLoading: boolean;
  modules?: ProjectModule[];
  orgHasModules: boolean | undefined; // undefined for unknown, useful for showing loading spinner
  orgHasParticipants: boolean | undefined; // undefined for unknown, useful for showing loading spinner
  projectsWithModules: Project[];
  setCurrentAcceleratorProject: (projectId: string | number) => void;
};

// default values pointing to nothing
export const ParticipantContext = createContext<ParticipantData>({
  allAcceleratorProjects: [],
  isLoading: true,
  orgHasModules: false,
  orgHasParticipants: false,
  projectsWithModules: [],
  // eslint-disable-next-line @typescript-eslint/no-empty-function
  setCurrentAcceleratorProject: () => {},
});
ParticipantContext.displayName = 'ParticipantContext';

export const useParticipantData = () => useContext(ParticipantContext);
