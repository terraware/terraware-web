import { type JSX, useMemo } from 'react';

import { Box, Grid, Typography, useTheme } from '@mui/material';
import { Button } from '@terraware/web-components';

import Page from 'src/components/Page';
import Card from 'src/components/common/Card';
import TextWithLink from 'src/components/common/TextWithLink';
import Icon from 'src/components/common/icon/Icon';
import { IconName } from 'src/components/common/icon/icons';
import { useDocLinks } from 'src/docLinks';
import useNavigateTo from 'src/hooks/useNavigateTo';
import { useLocalization } from 'src/providers';
import { useListRequestTypesQuery } from 'src/queries/generated/support';
import {
  ORDERED_SUPPORT_REQUEST_TYPES,
  getSupportRequestDescription,
  getSupportRequestIconName,
  getSupportRequestName,
} from 'src/types/Support';
import useDeviceInfo from 'src/utils/useDeviceInfo';

type ListItemContent = {
  icon?: IconName;
  title: string;
  description: string;
  buttonText: string;
  onClick: () => void;
};
export default function HelpSupportHome(): JSX.Element {
  const { strings } = useLocalization();
  const { isMobile, isDesktop } = useDeviceInfo();
  const docLinks = useDocLinks();
  const theme = useTheme();
  const { goToContactUsForm } = useNavigateTo();
  const { currentData } = useListRequestTypesQuery();
  const types = currentData?.types;

  const knowledgeBaseItem: ListItemContent = useMemo(() => {
    return {
      icon: 'iconLibrary',
      title: strings.KNOWLEDGE_BASE,
      description: strings.DESCRIPTION_KNOWLEDGE_BASE,
      buttonText: strings.KNOWLEDGE_BASE,
      onClick: () => window.open(docLinks.knowledge_base),
    };
  }, [strings, docLinks.knowledge_base]);

  const jiraListItems = useMemo(() => {
    return ORDERED_SUPPORT_REQUEST_TYPES.filter((type) => (types ?? []).includes(type)).map(
      (type): ListItemContent => ({
        icon: getSupportRequestIconName(type),
        title: getSupportRequestName(type, strings),
        description: getSupportRequestDescription(type, strings),
        buttonText: getSupportRequestName(type, strings),
        onClick: () => goToContactUsForm(type),
      })
    );
  }, [types, goToContactUsForm, strings]);

  const listItemContent = useMemo(() => [knowledgeBaseItem, ...jiraListItems], [jiraListItems, knowledgeBaseItem]);

  return (
    <Page title={strings.HELP_SUPPORT} titleComponent='h1' contentStyle={{ display: 'block' }}>
      <Card flushMobile>
        <Grid
          container
          sx={{
            backgroundColor: theme.palette.TwClrBg,
          }}
        >
          <Grid
            size={12}
            sx={{
              paddingBottom: theme.spacing(2),
              borderBottom: `1px solid ${theme.palette.TwClrBrdrTertiary}`,
            }}
          >
            <Grid
              size={12}
              sx={{
                marginBottom: theme.spacing(1),
                display: 'flex',
                alignItems: 'center',
              }}
            >
              <Typography
                color={theme.palette.TwClrTxt}
                sx={{
                  fontSize: '20px',
                  fontWeight: 600,
                  flexGrow: 1,
                }}
              >
                {strings.THANK_YOU_FOR_USING_TERRAWARE}
              </Typography>
            </Grid>

            <Grid
              size={12}
              sx={{
                flexDirection: 'column',
              }}
            >
              <Typography
                sx={{
                  fontSize: '16px',
                  display: 'inline',
                }}
              >
                <TextWithLink
                  href={docLinks.terraformation}
                  isExternal={true}
                  text={strings.TERRAWARE_IS_SOFTWARE}
                  fontSize='16px'
                  style={{ position: 'relative', bottom: '1px' }}
                />
                {' ' /* whitespace between the sentences */}
                <TextWithLink
                  href={docLinks.terraformation_software_solutions}
                  isExternal={true}
                  text={strings.FOR_A_FULL_OVERVIEW}
                  fontSize='16px'
                  style={{ position: 'relative', bottom: '1px' }}
                />
              </Typography>
            </Grid>
          </Grid>
          {listItemContent.map((item) => {
            return (
              <Grid key={item.title} size={12}>
                <Box
                  sx={{
                    marginTop: theme.spacing(3),
                    marginBottom: theme.spacing(2),
                    display: 'flex',
                    alignItems: 'center',
                  }}
                >
                  {item.icon && <Icon size='medium' name={item.icon} />}
                  <Typography
                    color={theme.palette.TwClrTxt}
                    sx={{
                      fontSize: '20px',
                      fontWeight: 600,
                    }}
                  >
                    &nbsp;{item.title}
                  </Typography>
                </Box>

                <Grid
                  size={isDesktop ? 9 : 12}
                  sx={{
                    flexDirection: isMobile ? 'column' : 'row',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <Box
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      flexShrink: '1',
                      flexGrow: '0',
                      marginRight: theme.spacing(3),
                    }}
                  >
                    <Typography
                      sx={{
                        fontSize: '16px',
                      }}
                    >
                      {item.description}
                    </Typography>
                  </Box>
                  <Box
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'right',
                      flexShrink: '0',
                      flexGrow: '1',
                      marginTop: isMobile ? theme.spacing(1) : 0,
                    }}
                  >
                    <Button
                      label={item.buttonText}
                      size='medium'
                      onClick={item.onClick}
                      priority='secondary'
                      type='productive'
                    />
                  </Box>
                </Grid>
              </Grid>
            );
          })}
        </Grid>
      </Card>
    </Page>
  );
}
