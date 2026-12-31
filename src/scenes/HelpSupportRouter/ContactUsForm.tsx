import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router';

import { Grid, Typography, useTheme } from '@mui/material';
import { useDeviceInfo } from '@terraware/web-components/utils';

import { Crumb } from 'src/components/BreadCrumbs';
import Page from 'src/components/Page';
import Card from 'src/components/common/Card';
import PageForm from 'src/components/common/PageForm';
import Textfield from 'src/components/common/Textfield/Textfield';
import { APP_PATHS } from 'src/constants';
import useNavigateTo from 'src/hooks/useNavigateTo';
import { useLocalization, useUser } from 'src/providers';
import { useListRequestTypesQuery, useSubmitRequestMutation } from 'src/queries/generated/support';
import {
  AttachmentRequest,
  SupportRequest,
  SupportRequestType,
  getSupportRequestInstructions,
  getSupportRequestName,
} from 'src/types/Support';
import useForm from 'src/utils/useForm';
import useSnackbar from 'src/utils/useSnackbar';

import ContactUsAttachments from './ContactUsAttachments';

const MAX_FILES_LIMIT = 10;
const MAX_FILE_SIZE = 200;

const ContactUsForm = () => {
  const { isDesktop } = useDeviceInfo();
  const { strings } = useLocalization();
  const { user } = useUser();
  const theme = useTheme();
  const pathParams = useParams<{ requestType: string }>();
  const snackbar = useSnackbar();
  const { goToHelpSupport } = useNavigateTo();

  const styles: Record<string, Record<string, unknown>> = {
    textarea: {
      height: '120px',
    },
  };

  const crumbs: Crumb[] = useMemo(
    () => [
      {
        name: strings.HELP_SUPPORT,
        to: APP_PATHS.HELP_SUPPORT,
      },
    ],
    [strings]
  );

  const { currentData } = useListRequestTypesQuery();
  const types = currentData?.types;

  const [submitRequest, submitResult] = useSubmitRequestMutation();

  const supportRequestType: SupportRequestType | undefined = useMemo(() => {
    switch (pathParams.requestType) {
      case 'bug-report':
        return 'Bug Report';
      case 'contact-us':
        return 'Contact Us';
      case 'feature-request':
        return 'Feature Request';
      default:
        return undefined;
    }
  }, [pathParams]);

  useEffect(() => {
    // Navigate to contact us page for unrecognized or unsupported form type.
    if (
      types !== undefined &&
      supportRequestType !== undefined &&
      types.find((item) => item === supportRequestType) === undefined
    ) {
      goToHelpSupport();
    }
  }, [types, supportRequestType, goToHelpSupport]);

  const [supportRequest, , onChangeSupportRequest, onChangeSupportRequestCallback] = useForm<SupportRequest>({
    attachmentIds: [],
    description: '',
    summary: '',
    requestType: supportRequestType ?? 'Contact Us',
  });

  const [allAttachments, setAllAttachments] = useState<AttachmentRequest[]>([]);

  const [errorSummary, setErrorSummary] = useState<string>('');
  const [errorDescription, setErrorDescription] = useState<string>('');

  const onChangeAttachments = useCallback(
    (attachments: AttachmentRequest[]) => {
      setAllAttachments(attachments);
      onChangeSupportRequest(
        'attachmentIds',
        attachments
          .filter((attachment) => attachment.status === 'success')
          .map(({ temporaryAttachmentId }) => temporaryAttachmentId)
      );
    },
    [onChangeSupportRequest]
  );

  const submit = useCallback(() => {
    if (!supportRequest.summary) {
      setErrorSummary(strings.REQUIRED_FIELD);
    } else {
      setErrorSummary('');
    }

    if (!supportRequest.description) {
      setErrorDescription(strings.REQUIRED_FIELD);
    } else {
      setErrorDescription('');
    }
    if (supportRequest.summary && supportRequest.description) {
      void submitRequest(supportRequest);
    }
  }, [supportRequest, strings, submitRequest]);

  const handleOnSave = useCallback(() => {
    submit();
  }, [submit]);

  useEffect(() => {
    if (submitResult.isError) {
      snackbar.toastError();
    } else if (submitResult.isSuccess) {
      const issueKey = submitResult.data.issueKey;
      snackbar.toastSuccess(strings.formatString(strings.THANK_YOU_FOR_CONTACTING_SUPPORT, `${issueKey}`));
      goToHelpSupport();
    }
  }, [submitResult, snackbar, goToHelpSupport, strings]);

  const supportRequestTitle = useMemo(
    () => (supportRequestType ? getSupportRequestName(supportRequestType, strings) : ''),
    [supportRequestType, strings]
  );

  const supportRequestInstructions = useMemo(
    () => (supportRequestType ? getSupportRequestInstructions(supportRequestType, strings) : ''),
    [supportRequestType, strings]
  );

  // Confirming that no uploads are pending.
  const uploadCompleted = useMemo(
    () => allAttachments.every((attachment) => attachment.status !== 'pending'),
    [allAttachments]
  );

  return (
    <Page crumbs={crumbs} title={supportRequestTitle}>
      <PageForm
        busy={submitResult.isLoading}
        cancelID='cancelSupportRequest'
        onCancel={() => goToHelpSupport()}
        onSave={() => handleOnSave()}
        saveID='submitSupportRequest'
        saveButtonText={strings.SUBMIT}
        saveDisabled={!uploadCompleted}
      >
        <Card
          style={{
            display: 'flex',
            flexDirection: 'column',
            flexGrow: 1,
            marginBottom: theme.spacing(3),
            padding: theme.spacing(2),
          }}
        >
          <Grid container columnSpacing={theme.spacing(2)} rowSpacing={theme.spacing(2)}>
            <Grid size={12}>{supportRequestInstructions}</Grid>
            <Grid size={isDesktop ? 6 : 12}>
              <Textfield
                id={'name'}
                label={strings.NAME}
                value={user?.firstName + ' ' + user?.lastName}
                type={'text'}
                disabled
              />
            </Grid>
            <Grid size={isDesktop ? 6 : 12}>
              <Textfield id={'email'} label={strings.EMAIL} value={user?.email} type={'text'} disabled />
            </Grid>
            <Grid size={12}>
              <Textfield
                id={'summary'}
                label={strings.SUMMARY}
                onChange={onChangeSupportRequestCallback('summary')}
                value={supportRequest.summary}
                type={'text'}
                errorText={errorSummary}
                required={true}
              />
            </Grid>
            <Grid size={12}>
              <Textfield
                id={'description'}
                label={strings.DESCRIPTION}
                onChange={onChangeSupportRequestCallback('description')}
                value={supportRequest.description}
                styles={styles}
                type={'textarea'}
                errorText={errorDescription}
                required={true}
              />
            </Grid>
            <Grid size={12}>
              <Typography
                sx={{
                  fontSize: '14px',
                  lineHeight: '24px',
                  fontWeight: 400,
                  marginBottom: theme.spacing(1),
                  marginInlineEnd: theme.spacing(1),
                  display: 'inline',
                }}
              >
                {strings.ATTACHMENTS}
              </Typography>
              <Typography
                sx={{
                  color: theme.palette.TwClrTxtSecondary,
                  fontSize: '14px',
                  lineHeight: '24px',
                  fontWeight: 400,
                  marginBottom: theme.spacing(1),
                  display: 'inline',
                }}
              >
                {strings.formatString(strings.ATTACHMENT_DESCRIPTION, MAX_FILES_LIMIT, MAX_FILE_SIZE)}
              </Typography>
              <ContactUsAttachments maxFiles={MAX_FILES_LIMIT} onChange={onChangeAttachments} />
            </Grid>
          </Grid>
        </Card>
      </PageForm>
    </Page>
  );
};
export default ContactUsForm;
