import { type JSX } from 'react';

import { Box, Typography, useTheme } from '@mui/material';

const TitleBar = (props: {
  header?: string;
  title?: string;
  subtitle?: string;
  titleExtraComponent?: JSX.Element;
}): JSX.Element => {
  const { header, title, subtitle, titleExtraComponent } = props;
  const theme = useTheme();

  return (
    <Box
      sx={{
        margin: theme.spacing(2, 2, 0, 2),
        alignItems: 'center',
        justifyContent: 'space-between',
        display: 'flex',
        flexDirection: 'row',
      }}
    >
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <Typography
          color={theme.palette.TwClrTxt}
          sx={{
            fontSize: '14px',
            lineHeight: '20px',
            fontWeight: 400,
          }}
        >
          {header}
        </Typography>
        <Box
          sx={{
            display: 'flex',
          }}
        >
          <Typography
            color={theme.palette.TwClrTxt}
            sx={{
              fontSize: '24px',
              lineHeight: '32px',
              fontWeight: 600,
              margin: theme.spacing(1, 0),
              paddingRight: 1,
            }}
          >
            {title}
          </Typography>
          {titleExtraComponent}
        </Box>
        <Typography
          color={theme.palette.TwClrTxt}
          sx={{
            fontSize: '14px',
            lineHeight: '20px',
            fontWeight: 400,
          }}
        >
          {subtitle}
        </Typography>
      </Box>
    </Box>
  );
};

export default TitleBar;
