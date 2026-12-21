import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router';

import { Container, Grid, Typography, useTheme } from '@mui/material';
import { Textfield } from '@terraware/web-components';

import Page from 'src/components/Page';
import Card from 'src/components/common/Card';
import PageForm from 'src/components/common/PageForm';
import { EMAIL_REGEX } from 'src/constants';
import useAcceleratorConsole from 'src/hooks/useAcceleratorConsole';
import useNavigateTo from 'src/hooks/useNavigateTo';
import { useGetFundingEntityQuery, useInviteFunderMutation } from 'src/queries/generated/fundingEntities';
import strings from 'src/strings';
import { Funder } from 'src/types/FundingEntity';
import useDeviceInfo from 'src/utils/useDeviceInfo';
import useForm from 'src/utils/useForm';
import useSnackbar from 'src/utils/useSnackbar';

const FunderInviteView = () => {
  const { goToFundingEntity, goToSettings } = useNavigateTo();
  const theme = useTheme();
  const { isMobile } = useDeviceInfo();
  const pathParams = useParams<{ fundingEntityId: string }>();
  const fundingEntityId = Number(pathParams.fundingEntityId);
  const { data: getFundingEntityResponse } = useGetFundingEntityQuery(fundingEntityId);
  const { isAcceleratorRoute } = useAcceleratorConsole();
  const [record, , , onChangeCallback] = useForm<Partial<Funder>>({});
  const [emailError, setEmailError] = useState('');
  const snackbar = useSnackbar();

  const [inviteFunder, inviteResult] = useInviteFunderMutation();

  const fundingEntity = useMemo(() => getFundingEntityResponse?.fundingEntity, [getFundingEntityResponse]);

  const onCancel = useCallback(() => {
    if (isAcceleratorRoute) {
      if (fundingEntityId) {
        goToFundingEntity(fundingEntityId);
      }
    } else {
      goToSettings();
    }
  }, [fundingEntityId, goToFundingEntity, goToSettings, isAcceleratorRoute]);

  const onSendClick = useCallback(() => {
    if (!fundingEntityId) {
      snackbar.toastError();
      return;
    }

    if (!record.email || record.email === '') {
      setEmailError(strings.REQUIRED_FIELD);
      return;
    }

    if (!EMAIL_REGEX.test(record.email)) {
      setEmailError(strings.INCORRECT_EMAIL_FORMAT);
      return;
    }

    return inviteFunder({
      fundingEntityId,
      inviteFundingEntityFunderRequestPayload: { email: record.email },
    });
  }, [fundingEntityId, record.email, snackbar, inviteFunder]);

  useEffect(() => {
    if (inviteResult.isSuccess) {
      snackbar.toastSuccess(strings.FUNDER_ADDED);
      goToFundingEntity(fundingEntityId);
    } else if (inviteResult.isError) {
      snackbar.toastError();
    }
  }, [fundingEntityId, goToFundingEntity, inviteResult.isError, inviteResult.isSuccess, snackbar]);

  return (
    <Page
      title={strings.INVITE_FUNDER}
      description={strings.INVITE_FUNDER_DESCRIPTION}
      contentStyle={{ display: 'flex', flexDirection: 'column' }}
    >
      <PageForm
        cancelID={'cancelInviteFunder'}
        saveID={'saveInviteFunder'}
        onCancel={onCancel}
        onSave={onSendClick}
        saveButtonText={strings.SEND}
      >
        <Container
          maxWidth={false}
          sx={{
            display: 'flex',
            margin: '0 auto',
            paddingLeft: theme.spacing(isMobile ? 0 : 4),
            paddingRight: theme.spacing(isMobile ? 0 : 4),
            paddingTop: theme.spacing(5),
            width: isMobile ? '100%' : '800px',
          }}
        >
          <Card style={{ width: '800px', margin: 'auto' }}>
            <Grid size={12}>
              <Typography
                sx={{
                  fontSize: '20px',
                  fontWeight: 600,
                  lineHeight: '20px',
                }}
              >
                {fundingEntity?.name}
              </Typography>
            </Grid>
            <Grid sx={{ marginTop: theme.spacing(4) }} size={12}>
              <Textfield
                id='email'
                label={strings.EMAIL}
                type='text'
                onChange={onChangeCallback('email')}
                value={record.email}
                required={true}
                errorText={emailError}
              />
            </Grid>
            <Grid sx={{ marginTop: theme.spacing(2) }} size={12}>
              <Textfield id='firstName' label={strings.FIRST_NAME} type='text' value={'--'} disabled />
            </Grid>
            <Grid sx={{ marginTop: theme.spacing(2) }} size={12}>
              <Textfield id='lastName' label={strings.LAST_NAME} type='text' value={'--'} disabled />
            </Grid>
          </Card>
        </Container>
      </PageForm>
    </Page>
  );
};

export default FunderInviteView;
