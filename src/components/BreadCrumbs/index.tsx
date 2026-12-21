import { type JSX, MouseEvent, SyntheticEvent } from 'react';

import { Box, Typography, useTheme } from '@mui/material';
import { Icon } from '@terraware/web-components';

import BackToLink from 'src/components/common/BackToLink';
import Link from 'src/components/common/Link';

export type Crumb = {
  name: string; // name of crumb
  to?: string; // link to url/path
  onClick?: (e?: MouseEvent | SyntheticEvent) => void;
  replace?: boolean;
};

export type BreadCrumbsProps = {
  hierarchical?: boolean; // if true, the 'to' paths are hierarchical and concantenated, default is false (each 'to' is a fully qualified path)
  crumbs: Crumb[];
  disabled?: boolean;
};

export default function BreadCrumbs({ hierarchical, crumbs, disabled }: BreadCrumbsProps): JSX.Element {
  const theme = useTheme();
  const breadCrumbs: Crumb[] =
    hierarchical !== true
      ? crumbs
      : // construct the absolute paths using concatenation of previous paths
        crumbs.reduce((acc, curr) => {
          const crumb = {
            name: curr.name,
            to: [...acc.map((_, i) => crumbs[i].to), curr.to].join(''),
            replace: curr.replace,
          };
          return [...acc, crumb];
        }, [] as Crumb[]);

  return (
    <Box
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        flexWrap: 'wrap',
      }}
    >
      {breadCrumbs.map((crumb: Crumb, index: number) => (
        <Box
          key={index}
          sx={{
            display: 'inline-flex',
            alignItems: 'center',
          }}
        >
          {disabled ? (
            <Typography
              color={theme.palette.TwClrTxtBrand}
              id={`crumb_${index}`}
              sx={{
                alignItems: 'center',
                display: 'flex',
                fontSize: '14px',
                fontWeight: 500,
                lineHeight: '21px',
              }}
            >
              {index === 0 && (
                <Icon
                  name='caretLeft'
                  size='small'
                  style={{ fill: theme.palette.TwClrIcnBrand, marginRight: theme.spacing(1) }}
                />
              )}
              {crumb.name}
            </Typography>
          ) : index === 0 ? (
            <BackToLink
              id={`crumb_${index}`}
              to={crumb.to}
              onClick={crumb.onClick}
              name={crumb.name}
              replace={crumb.replace}
            />
          ) : (
            <Link id={`crumb_${index}`} to={crumb.to} onClick={crumb.onClick} replace={crumb.replace}>
              {crumb.name}
            </Link>
          )}
          {index + 1 !== breadCrumbs.length && (
            <Typography
              color={theme.palette.TwClrTxtTertiary}
              sx={{
                fontSize: '16px',
                fontWeight: 500,
                lineHeight: '24px',
              }}
            >
              &nbsp;/&nbsp;
            </Typography>
          )}
        </Box>
      ))}
    </Box>
  );
}
