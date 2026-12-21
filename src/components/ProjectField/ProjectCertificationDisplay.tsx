import { Box, Grid, Typography, useTheme } from '@mui/material';

import strings from 'src/strings';
import { CarbonCertifications } from 'src/types/AcceleratorProject';

const ProjectCertificationDisplay = ({ certifications }: { certifications?: CarbonCertifications }) => {
  const theme = useTheme();

  if (!certifications?.length) {
    return null;
  }

  const getImageSource = (certification: string) => {
    switch (certification) {
      case 'CCB Standard':
      default:
        return '/assets/carbon/CcbStandard.png';
    }
  };

  return (
    <>
      {certifications.map((certification) => (
        <Grid
          key={certification}
          size={{
            md: 4,
          }}
          sx={{
            paddingX: theme.spacing(2),
            marginY: theme.spacing(1),
          }}
        >
          <Box
            sx={{
              marginBottom: theme.spacing(1),
            }}
          >
            <Typography
              component={'span'}
              sx={{
                fontSize: '16px',
                fontWeight: 400,
                lineHeight: '24px',
              }}
            >
              {strings.CERTIFICATION}
            </Typography>
          </Box>
          <div>
            <img src={getImageSource(certification)} alt={certification} width='200px' />
          </div>
        </Grid>
      ))}
    </>
  );
};

export default ProjectCertificationDisplay;
