import React, { type JSX } from 'react';

import { Box, CircularProgress, Typography, useTheme } from '@mui/material';
import { IconName } from '@terraware/web-components';

import PanelTitle from 'src/components/PanelTitle';
import Link from 'src/components/common/Link';
import Icon from 'src/components/common/icon/Icon';
import { useLocalization } from 'src/providers';

interface Props {
  id: string;
  title: string;
  icon: IconName;
  statistic?: number | string;
  statisticLink?: string;
  loading: boolean;
  error: boolean;
  tooltipTitle?: NonNullable<React.ReactNode>;
}

export default function SummaryPaper({
  id,
  title,
  icon,
  statistic,
  statisticLink,
  loading,
  error,
  tooltipTitle,
}: Props): JSX.Element {
  const { strings } = useLocalization();
  const theme = useTheme();

  return (
    <>
      <Box sx={{ display: 'flex', alignItems: 'center', marginBottom: theme.spacing(3) }}>
        <Icon
          name={icon}
          size='medium'
          style={{
            fill: theme.palette.TwClrIcnSecondary,
            marginRight: theme.spacing(1),
          }}
        />
        <PanelTitle title={title} gutterBottom={false} tooltipTitle={tooltipTitle} />
      </Box>
      {error && strings.GENERIC_ERROR}
      {loading && <CircularProgress id={`spinner-summary-${id}`} />}
      {statistic !== undefined &&
        (statisticLink ? (
          <Link to={statisticLink} style={{ display: 'block' }}>
            <Typography
              id={`${id}-current`}
              component='p'
              sx={{
                fontSize: '32px',
                fontWeight: 600,
                color: 'inherit',
              }}
            >
              {statistic}
            </Typography>
          </Link>
        ) : (
          <Typography
            id={`${id}-current`}
            component='p'
            sx={{
              fontSize: '32px',
              fontWeight: 600,
            }}
          >
            {statistic}
          </Typography>
        ))}
    </>
  );
}
