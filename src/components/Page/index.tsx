import React, { CSSProperties, type JSX, useCallback, useState } from 'react';

import { Box, CircularProgress, Grid, SxProps, Theme, Typography, useTheme } from '@mui/material';
import { Button, IconName } from '@terraware/web-components';
import { useDeviceInfo } from '@terraware/web-components/utils';

import BreadCrumbs, { Crumb } from 'src/components/BreadCrumbs';
import PageSnackbar from 'src/components/PageSnackbar';
import PageHeaderWrapper from 'src/components/common/PageHeaderWrapper';
import TfMain from 'src/components/common/TfMain';

type ButtonType = {
  title: string;
  onClick: () => void;
};

export type PrimaryButtonType = ButtonType & {
  icon?: IconName;
};

export type PageProps = {
  children?: React.ReactNode;
  containerStyles?: CSSProperties;
  titleStyle?: SxProps<Theme>;
  contentStyle?: Record<string, string | number>;
  titleContainerStyle?: SxProps<Theme>;
  crumbs?: Crumb[];
  disabledCrumbs?: boolean;
  hierarchicalCrumbs?: boolean;
  isLoading?: boolean;
  primaryButton?: PrimaryButtonType;
  leftComponent?: JSX.Element;
  rightComponent?: React.ReactNode;
  title?: React.ReactNode;
  titleComponent?: 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
  description?: string;
  descriptionStyle?: SxProps<Theme>;
  leftComponentGridSize?: number;
  rightComponentGridSize?: number;
  collapsibleHeader?: boolean;
  stickyHeader?: boolean;
  stickyHeaderElevated?: boolean;
  // Rendered on its own row under the title, inside the header wrapper.
  subHeader?: React.ReactNode;
};

/**
 * A generic page structure with bread crumbs, title, header wrapper and instantiated children.
 */
export default function Page({
  children,
  containerStyles,
  contentStyle,
  titleStyle,
  titleContainerStyle,
  crumbs,
  disabledCrumbs,
  hierarchicalCrumbs,
  isLoading,
  primaryButton,
  leftComponent,
  rightComponent,
  title,
  titleComponent,
  description,
  descriptionStyle,
  leftComponentGridSize,
  rightComponentGridSize,
  collapsibleHeader,
  stickyHeader,
  stickyHeaderElevated,
  subHeader,
}: PageProps): JSX.Element {
  // A callback ref backed by state: when the row mounts, Page re-renders and hands the real element
  // to PageHeaderWrapper. A plain ref would leave nextElement null on the first paint, so a
  // permanently fixed (sticky) header could not reserve its height and would overlap the first row
  // until some unrelated re-render happened.
  const [firstRowEl, setFirstRowEl] = useState<HTMLElement | null>(null);
  const firstRowRef = useCallback((node: HTMLElement | null) => setFirstRowEl(node), []);
  const theme = useTheme();
  const { isDesktop, isMobile } = useDeviceInfo();
  const headerPaddingX = isMobile ? 0 : theme.spacing(2);
  const headerInset = isMobile ? 0 : theme.spacing(3);
  const actionStyle: SxProps<Theme> = {
    paddingLeft: isDesktop ? 0 : headerInset,
    textAlign: isDesktop ? 'right' : 'left',
    ...(isMobile && { '& > .button': { marginLeft: 0 } }),
  };

  if (isLoading) {
    return (
      <TfMain>
        <CircularProgress sx={{ margin: 'auto' }} />
      </TfMain>
    );
  }

  return (
    <TfMain style={containerStyles}>
      <PageHeaderWrapper
        alwaysVisible={stickyHeader}
        collapsible={collapsibleHeader}
        elevated={stickyHeaderElevated}
        nextElement={firstRowEl}
      >
        <>
          {crumbs && (
            <BreadCrumbs crumbs={crumbs} disabled={disabledCrumbs} hierarchical={hierarchicalCrumbs ?? true} />
          )}
        </>
        <Grid
          container
          sx={[
            {
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: theme.spacing(2),
              paddingX: headerPaddingX,
            },
            ...(Array.isArray(titleContainerStyle) ? titleContainerStyle : [titleContainerStyle]),
          ]}
        >
          {title && typeof title !== 'string' && (
            <Grid
              size={{
                xs: leftComponentGridSize !== undefined && rightComponentGridSize !== undefined ? 12 : 8,

                md:
                  leftComponentGridSize !== undefined && rightComponentGridSize !== undefined
                    ? 12 - (leftComponentGridSize + rightComponentGridSize)
                    : undefined,
              }}
            >
              {title}
            </Grid>
          )}
          {title && typeof title === 'string' && (
            <Grid
              size={{
                md:
                  leftComponentGridSize !== undefined && rightComponentGridSize !== undefined
                    ? 12 - (leftComponentGridSize + rightComponentGridSize)
                    : undefined,
              }}
            >
              <Typography
                component={titleComponent ?? 'p'}
                sx={{
                  paddingLeft: headerInset,
                  fontSize: '24px',
                  fontWeight: 600,
                  color: theme.palette.TwClrBaseGray800,
                  ...titleStyle,
                }}
              >
                {title}
              </Typography>
            </Grid>
          )}
          {leftComponent && (
            <Grid
              style={{ marginRight: 'auto', paddingLeft: isDesktop ? 0 : headerInset }}
              size={{
                md: leftComponentGridSize ?? 4,
                xs: 12,
              }}
            >
              {leftComponent}
            </Grid>
          )}
          {rightComponent && (
            <Grid
              sx={actionStyle}
              size={{
                md: rightComponentGridSize ?? 4,
                xs: 12,
              }}
            >
              {rightComponent}
            </Grid>
          )}

          {primaryButton && (
            <Grid
              sx={actionStyle}
              size={{
                md: 4,
                xs: 12,
              }}
            >
              <Button
                id={`${primaryButton.title}_id}`}
                icon={primaryButton.icon}
                label={primaryButton.title}
                onClick={primaryButton.onClick}
                size='medium'
              />
            </Grid>
          )}
        </Grid>
        {subHeader && (
          <Grid
            size={12}
            sx={[
              {
                marginBottom: theme.spacing(2),
                paddingX: headerPaddingX,
              },
              ...(Array.isArray(titleContainerStyle) ? titleContainerStyle : [titleContainerStyle]),
            ]}
          >
            <Box sx={{ paddingLeft: headerInset }}>{subHeader}</Box>
          </Grid>
        )}
        {description ? (
          <Grid
            size={12}
            sx={[
              {
                marginBottom: theme.spacing(2),
                paddingX: headerPaddingX,
              },
              ...(Array.isArray(titleContainerStyle) ? titleContainerStyle : [titleContainerStyle]),
            ]}
          >
            <Typography
              sx={{
                margin: 0,
                fontSize: '14px',
                fontWeight: 400,
                paddingLeft: headerInset,
                ...descriptionStyle,
              }}
            >
              {description}
            </Typography>
          </Grid>
        ) : (
          ''
        )}
      </PageHeaderWrapper>
      <Grid ref={firstRowRef} size={12}>
        <PageSnackbar />
      </Grid>
      <Grid container sx={contentStyle}>
        {children}
      </Grid>
    </TfMain>
  );
}
