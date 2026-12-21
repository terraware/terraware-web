import { Box, Grid, Typography, useTheme } from '@mui/material';

import { ProjectFieldProps } from '.';

const ProjectFieldTextAreaDisplay = ({ label, value }: ProjectFieldProps) => {
  const theme = useTheme();

  return (
    <Grid
      size={{
        xs: 12,
        md: 6,
      }}
      sx={{
        margin: `${theme.spacing(2)} 0`,
        minHeight: '144px',
      }}
    >
      <Box
        sx={{
          paddingX: theme.spacing(2),
        }}
      >
        <Typography
          sx={{
            fontSize: '16px',
            lineHeight: '24px',
            fontWeight: 600,
            marginBottom: theme.spacing(1),
          }}
        >
          {label}
        </Typography>
        <Typography
          sx={{
            fontSize: '16px',
            lineHeight: '24px',
            fontWeight: 400,
            whiteSpace: 'pre-wrap',
            wordBreak: 'break-word',
          }}
        >
          {value}
        </Typography>
      </Box>
    </Grid>
  );
};

export default ProjectFieldTextAreaDisplay;
