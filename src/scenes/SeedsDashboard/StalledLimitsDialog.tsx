import { useState } from 'react';

import { Alert, Box, CircularProgress, InputAdornment, TextField, Typography, useTheme } from '@mui/material';
import { Button } from '@terraware/web-components';

import DialogBox from 'src/components/common/DialogBox/DialogBox';
import FormattedNumber from 'src/components/common/FormattedNumber';
import { useTrackEvent } from 'src/hooks/useTrackEvent';
import { useTrackModalAbandonment } from 'src/hooks/useTrackModalAbandonment';
import { MIXPANEL_EVENTS, type MixpanelEventPropertyMap } from 'src/mixpanelEvents';
import { useLocalization } from 'src/providers';
import {
  type GetSeedBankStalledPreviewApiArg,
  useGetSeedBankStalledPreviewQuery,
} from 'src/queries/generated/seedBankDashboard';
import {
  type GetAccessionStalledLimitsResponsePayload,
  type UpdateAccessionStalledLimitsRequestPayload,
  useUpdateAccessionStalledLimitsMutation,
} from 'src/queries/generated/seedBankStalledLimits';
import { stateName } from 'src/types/Accession';

import { stalledStages } from './stalledStages';

type Props = {
  scope: GetSeedBankStalledPreviewApiArg;
  limits: GetAccessionStalledLimitsResponsePayload | undefined;
  limitsFailed: boolean;
  onClose: () => void;
};

type LimitKey = (typeof stalledStages)[number][1];
type LimitsChanged = MixpanelEventPropertyMap[MIXPANEL_EVENTS.SEEDS_DASHBOARD_STALLED_LIMITS_CHANGED];

const analyticsStages = {
  'Awaiting Check-In': 'awaiting_check_in',
  'Awaiting Processing': 'awaiting_processing',
  Processing: 'processing',
  Drying: 'drying',
} as const;

const parseDays = (raw: string) => {
  const days = Number(raw);
  return /^\d+$/.test(raw) && days >= 1 && days <= 365 ? days : undefined;
};

const StalledLimitsDialog = ({ scope, limits, limitsFailed, onClose }: Props) => {
  const { strings } = useLocalization();
  const trackEvent = useTrackEvent();
  const markSubmitted = useTrackModalAbandonment('seeds_dashboard_stalled_limits', true);
  const { palette } = useTheme();
  const [draft, setDraft] = useState<Partial<Record<LimitKey, string>>>({});
  const [reset, setReset] = useState(false);
  const { currentData: preview, isError: previewFailed } = useGetSeedBankStalledPreviewQuery(scope);
  const [updateLimits, { isLoading: saving, isError: saveFailed }] = useUpdateAccessionStalledLimitsMutation();
  const rows = limits
    ? stalledStages.map(([stage, key, defaultDays]) => {
        const raw = draft[key] ?? String(limits[key]);
        return { stage, key, defaultDays, raw, days: parseDays(raw) };
      })
    : [];
  const canSave = rows.every(({ days }) => days !== undefined) && rows.some(({ days, key }) => days !== limits?.[key]);

  const save = () => {
    if (!canSave || saving) {
      return;
    }
    const payload: UpdateAccessionStalledLimitsRequestPayload = {};
    for (const { key, days, defaultDays } of rows) {
      if (days !== defaultDays) {
        payload[key] = days;
      }
    }
    void updateLimits({ organizationId: scope.organizationId, updateAccessionStalledLimitsRequestPayload: payload })
      .unwrap()
      .then(
        () => {
          markSubmitted();
          trackEvent(MIXPANEL_EVENTS.SEEDS_DASHBOARD_STALLED_LIMITS_CHANGED, {
            stages: rows.filter(({ days, key }) => days !== limits?.[key]).map(({ stage }) => analyticsStages[stage]),
            limits: Object.fromEntries(
              rows.map(({ stage, days }) => [analyticsStages[stage], days])
            ) as LimitsChanged['limits'],
            reset,
          });
          onClose();
        },
        () => undefined
      );
  };

  return (
    <DialogBox
      open
      size='medium'
      scrolled
      skrim
      title={strings.STALLED_LIMITS}
      onClose={saving ? undefined : onClose}
      leftButton={
        <Button
          label={strings.RESET_TO_DEFAULTS}
          priority='ghost'
          disabled={saving || rows.every(({ days, defaultDays }) => days === defaultDays)}
          onClick={() => {
            setDraft(Object.fromEntries(stalledStages.map(([, key, days]) => [key, String(days)])));
            setReset(true);
          }}
        />
      }
      rightButtons={[
        <Button key='cancel' label={strings.CANCEL} priority='secondary' onClick={onClose} disabled={saving} />,
        <Button key='save' label={strings.SAVE} disabled={!canSave || saving} processing={saving} onClick={save} />,
      ]}
    >
      <Typography variant='body2'>{strings.STALLED_LIMITS_DESCRIPTION}</Typography>
      {(limitsFailed || previewFailed || saveFailed) && <Alert severity='error'>{strings.GENERIC_ERROR}</Alert>}
      {!limits && !limitsFailed && <CircularProgress aria-label={strings.LOADING} size={20} />}
      {rows.map(({ stage, key, defaultDays, raw, days }) => {
        const count =
          days === undefined || !preview
            ? undefined
            : Object.entries(preview.countsByStageAndDays[stage] ?? {}).reduce(
                (total, [bucket, amount]) => total + (Number(bucket) > days ? amount : 0),
                0
              );
        const label = stateName(stage);
        return (
          <Box
            key={stage}
            display='grid'
            gridTemplateColumns={{ xs: 'minmax(0, 1fr) auto', sm: 'minmax(0, 1fr) minmax(0, 1fr) auto' }}
            gap={1.5}
            alignItems='center'
            borderTop={1}
            borderColor={palette.TwClrBrdrTertiary}
            mt={2}
            pt={2}
          >
            <Box gridColumn={{ xs: '1 / -1', sm: 'auto' }}>
              <Typography fontWeight={600}>{label}</Typography>
              <Typography variant='body2' color={palette.TwClrTxtSecondary}>
                {strings.formatString(strings.DEFAULT_X_DAYS, defaultDays)}
              </Typography>
            </Box>
            <TextField
              label={strings.STALLED_AFTER}
              size='small'
              value={raw}
              onChange={(event) => setDraft({ ...draft, [key]: event.target.value })}
              disabled={saving}
              error={days === undefined}
              helperText={days === undefined ? strings.STALLED_LIMIT_VALIDATION : undefined}
              slotProps={{
                htmlInput: {
                  inputMode: 'numeric',
                  'aria-label': strings.formatString(strings.X_STALLED_AFTER, label).toString(),
                },
                input: { endAdornment: <InputAdornment position='end'>{strings.DAYS}</InputAdornment> },
              }}
            />
            <Box textAlign='right'>
              <Typography variant='body2' color={palette.TwClrTxtSecondary}>
                {strings.STALLED_NOW}
              </Typography>
              <Typography fontWeight={600}>{count === undefined ? '–' : <FormattedNumber value={count} />}</Typography>
            </Box>
          </Box>
        );
      })}
    </DialogBox>
  );
};

export default StalledLimitsDialog;
