import React, { ReactNode, useMemo } from 'react';

import { Box, Card, Grid, Typography, useTheme } from '@mui/material';
import { Button } from '@terraware/web-components';
import { useDeviceInfo } from '@terraware/web-components/utils';
import { DateTime } from 'luxon';

import Link from 'src/components/common/Link';
import useNavigateTo from 'src/hooks/useNavigateTo';
import { useTrackEvent } from 'src/hooks/useTrackEvent';
import { MIXPANEL_EVENTS } from 'src/mixpanelEvents';
import { useLocalization } from 'src/providers';
import strings from 'src/strings';
import { DeliverableStatusTypeWithOverdue } from 'src/types/Deliverables';
import { ModuleContentType, ModuleEventType } from 'src/types/Module';
import { getLongDate, getLongDateTime } from 'src/utils/dateFormatter';

import DeliverableStatusBadge from './ModuleDeliverableStatusBadge';
import ModuleEventSessionCard from './ModuleEventSessionCard';

const ModuleContentSection = ({ children }: { children: React.ReactNode }) => {
  return (
    <Box
      sx={{
        flexDirection: 'row',
        marginBottom: '16px',
      }}
    >
      {children}
    </Box>
  );
};

type ModuleContent = {
  type: ModuleContentType;
  label: string;
  onClick: (type: ModuleContentType) => void;
};

const MODULE_CONTENTS = (module: ModuleDetails, navigate: (type: ModuleContentType) => void): ModuleContent[] => {
  const content: ModuleContent[] = [];

  if (module.additionalResources) {
    content.push({
      type: 'additionalResources',
      label: strings.ADDITIONAL_RESOURCES,
      onClick: (type) => {
        navigate(type);
      },
    });
  }

  if (module.preparationMaterials) {
    content.push({
      type: 'preparationMaterials',
      label: strings.PREPARATION_MATERIALS,
      onClick: (type) => {
        navigate(type);
      },
    });
  }

  return content;
};

export type DeliverableDetails = {
  dueDate?: DateTime;
  name: string;
  onClick: () => void;
  status: DeliverableStatusTypeWithOverdue;
  useButton?: boolean;
};

type EventDetails = {
  id: number;
  type: ModuleEventType;
  onClick: () => void;
  startTime?: string;
};

type ModuleDetails = {
  id: number;
  isActive: boolean;
  title: string;
  name: string;
  overview?: string;
  additionalResources?: string;
  preparationMaterials?: string;
};

type ModuleDetailsCardProp = {
  deliverables?: DeliverableDetails[];
  events?: EventDetails[];
  module: ModuleDetails;
  projectId: number;
  showSimplifiedStatus?: boolean;
  children?: ReactNode;
};

const ModuleDetailsCard = ({
  deliverables,
  events,
  module,
  projectId,
  showSimplifiedStatus = false,
  children,
}: ModuleDetailsCardProp) => {
  const { activeLocale } = useLocalization();
  const theme = useTheme();
  const trackEvent = useTrackEvent();

  const { goToModuleContent } = useNavigateTo();

  const getDueDateLabelColor = (dueDate: DateTime) => {
    const isCurrentModule = module.isActive;
    const today = DateTime.now().startOf('day');
    const dueDateStart = dueDate.startOf('day');

    // if due date is in the past, item is overdue
    if (dueDateStart < today) {
      return theme.palette.TwClrTxtDanger;
    }

    if (!isCurrentModule) {
      return theme.palette.TwClrTxt;
    }

    return theme.palette.TwClrTxtWarning;
  };

  const { isTablet, isMobile } = useDeviceInfo();

  const wrap = () => {
    if (isMobile || isTablet) {
      return 'wrap';
    }
    return 'nowrap';
  };

  const gridSize = () => {
    if (isMobile || isTablet) {
      return 12;
    }
    return 'auto';
  };

  const whiteSpace = () => {
    if (isMobile || isTablet) {
      return 'pre-line';
    }
    return 'nowrap';
  };

  const contents = useMemo(
    () => (module ? MODULE_CONTENTS(module, (type) => goToModuleContent(projectId, module.id, type)) : []),
    [module, goToModuleContent, projectId]
  );

  return (
    <Card
      sx={{
        borderRadius: '24px',
        boxShadow: 'none',
        display: 'flex',
        flexDirection: 'column',
        flexGrow: 1,
        marginBottom: theme.spacing(3),
        padding: `${theme.spacing(2)} ${theme.spacing(1)}`,
      }}
    >
      <Grid container spacing={theme.spacing(1)}>
        <Grid style={{ flexGrow: 1, padding: `${theme.spacing(1)} ${theme.spacing(3)}` }} size='grow'>
          <ModuleContentSection>
            <Grid container>
              <Grid size={12}>
                <Typography
                  sx={{
                    fontSize: '16px',
                    fontWeight: 500,
                    lineHeight: '24px',
                  }}
                >
                  {module.title}
                </Typography>
              </Grid>
              <Grid size={12}>
                <Typography
                  sx={{
                    fontSize: '24px',
                    lineHeight: '32px',
                    fontWeight: 600,
                  }}
                >
                  {module.name}
                </Typography>
              </Grid>
            </Grid>
          </ModuleContentSection>

          <ModuleContentSection>
            <Box dangerouslySetInnerHTML={{ __html: module.overview || '' }} />
          </ModuleContentSection>

          {(!!contents.length || !!deliverables?.length) && (
            <ModuleContentSection>
              <Typography
                sx={{
                  fontSize: '20px',
                  lineHeight: '28px',
                  fontWeight: 600,
                }}
              >
                {strings.THIS_MODULE_CONTAINS}
              </Typography>
            </ModuleContentSection>
          )}

          {
            <>
              {deliverables?.map((deliverable, index) => (
                <ModuleContentSection key={index}>
                  <Grid
                    container
                    columnSpacing={theme.spacing(2)}
                    sx={{
                      marginTop: theme.spacing(2),
                      alignItems: 'center',
                      justifyContent: 'flex-start',
                      flexWrap: wrap(),
                    }}
                  >
                    {deliverable.useButton ? (
                      <Grid
                        size={12}
                        sx={{
                          flexGrow: 0,
                        }}
                      >
                        <Box
                          sx={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            width: '50%',
                          }}
                        >
                          <Box
                            sx={{
                              display: 'flex',
                              alignItems: 'center',
                            }}
                          >
                            <DeliverableStatusBadge
                              showSimplifiedStatus={showSimplifiedStatus}
                              status={deliverable.status || 'Not Submitted'}
                            />
                            <Typography
                              sx={{
                                paddingLeft: '8px',
                                fontWeight: 500,
                              }}
                            >
                              {deliverable.name}
                            </Typography>
                          </Box>
                          <Button onClick={deliverable.onClick} label={strings.GET_STARTED} priority='secondary' />
                        </Box>
                      </Grid>
                    ) : (
                      <>
                        <Grid
                          size={gridSize()}
                          sx={{
                            flexGrow: 0,
                          }}
                        >
                          <DeliverableStatusBadge
                            showSimplifiedStatus={showSimplifiedStatus}
                            status={deliverable.status || 'Not Submitted'}
                          />
                        </Grid>
                        <Grid
                          size={gridSize()}
                          sx={{
                            flexGrow: 0,
                          }}
                        >
                          <Link fontSize='16px' onClick={deliverable.onClick} style={{ textAlign: 'left' }}>
                            {deliverable.name}
                          </Link>
                        </Grid>
                      </>
                    )}
                    {deliverable.dueDate && activeLocale && (
                      <Grid
                        size={gridSize()}
                        sx={{
                          flexGrow: 0,
                        }}
                      >
                        <Typography
                          component='span'
                          sx={{
                            fontSize: '16px',
                            fontWeight: 600,
                            lineHeight: '24px',
                            whiteSpace: whiteSpace(),
                            color: getDueDateLabelColor(deliverable.dueDate),
                            marginLeft: '8px',
                          }}
                        >
                          {strings.formatString(strings.DUE, getLongDate(deliverable.dueDate.toString(), activeLocale))}
                        </Typography>
                      </Grid>
                    )}
                  </Grid>
                </ModuleContentSection>
              ))}
            </>
          }

          {contents.map((content, index) => (
            <ModuleContentSection key={index}>
              <Link
                fontSize='16px'
                onClick={() => {
                  trackEvent(MIXPANEL_EVENTS.ACCELERATOR_MODULE_ADDITIONAL_LINK_CLICKED, {
                    type: content.type,
                    moduleId: module.id,
                  });
                  goToModuleContent(projectId, module.id, content.type);
                }}
              >
                {content.label}
              </Link>
            </ModuleContentSection>
          ))}
        </Grid>

        {!!events?.length && (
          <Grid>
            {events.map((event) => (
              <ModuleEventSessionCard
                key={event.id}
                label={event.type}
                onClickButton={event.onClick}
                value={event.startTime ? getLongDateTime(event.startTime, activeLocale) : ''}
              />
            ))}
          </Grid>
        )}
      </Grid>

      {children && <ModuleContentSection>{children}</ModuleContentSection>}
    </Card>
  );
};

export default ModuleDetailsCard;
