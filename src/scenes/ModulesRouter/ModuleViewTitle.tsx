import { Box, Typography } from '@mui/material';

import { useProjects } from 'src/hooks/useProjects';
import { ProjectModule } from 'src/types/Module';
import { getDateRangeString } from 'src/utils/dateFormatter';

type ModulePageTitleProps = {
  module: ProjectModule | undefined;
  projectId: number;
};

const ModuleViewTitle = ({ module, projectId }: ModulePageTitleProps) => {
  const { selectedProject: project } = useProjects({ projectId });

  return (
    <Box
      sx={{
        alignItems: 'center',
        display: 'flex',
        flexDirection: 'row',
        flexWrap: 'wrap',
        marginTop: '16px',
        width: '100%',
      }}
    >
      <Typography
        sx={{
          fontSize: '24px',
          lineHeight: '32px',
          fontWeight: 600,
          paddingRight: '24px',
          whiteSpace: 'nowrap',
        }}
      >
        {project?.name ?? ''}
      </Typography>

      <Box
        sx={{
          alignItems: 'center',
          display: 'flex',
          flexDirection: 'row',
        }}
      >
        {module && (
          <Typography
            sx={{
              fontSize: '20px',
              lineHeight: '28px',
              fontWeight: 600,
              paddingRight: '8px',
            }}
          >
            {module.title}
          </Typography>
        )}

        {module?.startDate && module?.endDate && (
          <Typography
            sx={{
              fontSize: '16px',
              fontWeight: 400,
              lineHeight: '24px',
            }}
          >
            {getDateRangeString(module?.startDate, module?.endDate)}
          </Typography>
        )}
      </Box>
    </Box>
  );
};

export default ModuleViewTitle;
