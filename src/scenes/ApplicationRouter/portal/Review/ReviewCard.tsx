import { type JSX, useCallback } from 'react';

import { Box, Typography, useTheme } from '@mui/material';
import { skipToken } from '@reduxjs/toolkit/query';

import Card from 'src/components/common/Card';
import Button from 'src/components/common/button/Button';
import usePathApplicationId from 'src/hooks/usePathApplicationId';
import { useGetApplicationQuery, useSubmitApplicationMutation } from 'src/queries/generated/applications';
import strings from 'src/strings';
import useSnackbar from 'src/utils/useSnackbar';

type ReviewCardProps = {
  sections: {
    name: string;
    status?: 'Incomplete' | 'Complete';
  }[];
};

export const SUBMIT_APPLICATION_MUTATION_KEY = 'application-review-submit';

const ReviewCard = ({ sections }: ReviewCardProps): JSX.Element => {
  const theme = useTheme();

  const pathApplicationId = usePathApplicationId();
  const { currentData: applicationData, isFetching: isFetchingApplication } = useGetApplicationQuery(
    pathApplicationId ?? skipToken
  );
  const selectedApplication = applicationData?.application;
  const { toastSuccess, toastWarning } = useSnackbar();

  const [submitApplication, { isLoading }] = useSubmitApplicationMutation({
    fixedCacheKey: SUBMIT_APPLICATION_MUTATION_KEY,
  });

  const statusText = (status: 'Incomplete' | 'Complete') => (
    <Typography
      color={status === 'Incomplete' ? theme.palette.TwClrTxtDanger : theme.palette.TwClrTxtSuccess}
      sx={{
        display: 'inline',
        fontWeight: 'bold',
      }}
    >
      {status}
    </Typography>
  );

  const allSectionsCompleted = sections.every(({ status }) => status === 'Complete');

  const submit = useCallback(() => {
    if (!selectedApplication) {
      return;
    }
    void submitApplication(selectedApplication.id)
      .unwrap()
      .then(({ problems }) => {
        if (problems.length === 0) {
          toastSuccess(strings.SUCCESS);
        } else {
          toastWarning(`${strings.GENERIC_ERROR}: ${problems.toString()}`);
        }
      })
      .catch(() => undefined);
  }, [selectedApplication, submitApplication, toastSuccess, toastWarning]);

  return (
    <Card
      title={strings.REVIEW_YOUR_APPLICATION}
      style={{
        display: 'flex',
        flexDirection: 'column',
        flexGrow: 1,
        alignItems: 'center',
        padding: theme.spacing(3),
      }}
    >
      {sections.map(({ name, status }, index: number) => (
        <Box
          key={index}
          sx={{
            borderRadius: theme.spacing(1),
            borderColor: theme.palette.TwClrBaseGreen300,
            border: 1,
            paddingY: theme.spacing(1),
            marginBottom: theme.spacing(2),
            width: '600px',
          }}
        >
          <Typography
            align={'center'}
            color={theme.palette.TwClrTxt}
            sx={{
              fontSize: '16px',
              fontWeight: 400,
              lineHeight: '24px',
            }}
          >
            {strings.formatString(
              strings.REVIEW_APPLICATION_STATUS_TEXT,
              <b>{name}</b>,
              statusText(status ?? 'Incomplete')
            )}
          </Typography>
        </Box>
      ))}
      <Typography
        align={'center'}
        color={theme.palette.TwClrTxt}
        sx={{
          fontSize: '16px',
          fontWeight: 400,
          lineHeight: '24px',
          marginTop: theme.spacing(2),
          marginBottom: theme.spacing(2),
        }}
      >
        {allSectionsCompleted ? strings.REVIEW_APPLICATION_COMPLETE : strings.REVIEW_APPLICATION_INCOMPLETE}
      </Typography>

      <Button
        disabled={!allSectionsCompleted || isLoading || isFetchingApplication}
        label={strings.SUBMIT_APPLICATION}
        size='medium'
        onClick={() => submit()}
      />
    </Card>
  );
};

export default ReviewCard;
