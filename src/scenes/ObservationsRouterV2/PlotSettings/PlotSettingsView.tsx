import React, { useCallback, useId, useState } from 'react';
import { Navigate, generatePath, useParams } from 'react-router';

import { Box, FormControlLabel, Radio, RadioGroup, Typography, useTheme } from '@mui/material';
import { Button, Icon, Message } from '@terraware/web-components';

import Page from 'src/components/Page';
import Card from 'src/components/common/Card';
import { APP_PATHS } from 'src/constants';
import { useLocalization } from 'src/providers';
import {
  PlotSelectionSettingPayload,
  PreviewPlotSettingsApiArg,
  useGetPlotSettingsQuery,
} from 'src/queries/generated/plotSettings';

import PlotPrecisionDialog, { PlotPrecisionSelection } from './PlotPrecisionDialog';
import PlotPrecisionReview from './PlotPrecisionReview';
import PlotSettingsChangeHistory from './PlotSettingsChangeHistory';
import StratumPlotSettingsTable, {
  PlotPrecisionChip,
  PlotPrecisionLevel,
  usePlotPrecisionLabels,
} from './StratumPlotSettingsTable';
import usePlotSettingsAccess from './usePlotSettingsAccess';

const scopeCardLabelSx = {
  cursor: 'pointer',
  '&::after': { content: '""', position: 'absolute', inset: 0 },
};

const matchesStratumDraft = (saved: PlotSelectionSettingPayload, edit: PlotPrecisionSelection['setting']) => {
  if (saved.mode !== edit.mode) {
    return false;
  }
  switch (edit.mode) {
    case 'Precision Level':
      return saved.plotPrecisionLevel === edit.plotPrecisionLevel;
    case 'Custom':
      return (
        saved.confidenceLevel === edit.confidenceLevel &&
        saved.targetMarginOfError === edit.targetMarginOfError &&
        saved.variability === edit.variability
      );
    case 'Direct':
      return saved.observationType === 'Baseline Survey'
        ? saved.numPermanentPlots === 0 &&
            saved.numTemporaryPlots === (edit.numPermanentPlots ?? 0) + (edit.numTemporaryPlots ?? 0)
        : saved.numPermanentPlots === edit.numPermanentPlots && saved.numTemporaryPlots === edit.numTemporaryPlots;
  }
};

const PlotSettingsView = () => {
  const { plantingSiteId } = useParams<{ plantingSiteId: string }>();
  const siteId = Number(plantingSiteId);
  const { site, canView, canEdit, isLoading } = usePlotSettingsAccess(siteId);
  const { currentData: settings, isError } = useGetPlotSettingsQuery(siteId, { skip: !canView });
  const { activeLocale, strings } = useLocalization();
  const theme = useTheme();
  const precisionLabels = usePlotPrecisionLabels();
  const scopeId = useId();
  const [scope, setScope] = useState<{ siteId: number; perStratum: boolean }>();
  const hasOverrides = settings?.strata.some((stratum) =>
    stratum.settings.some(
      (setting) =>
        setting.mode !== 'Precision Level' || setting.plotPrecisionLevel !== settings.defaultPlotPrecisionLevel
    )
  );
  const perStratum = scope?.siteId === siteId ? scope.perStratum : !!hasOverrides;
  const [editor, setEditor] = useState<{ siteId: number; stratumId?: number }>();
  const activeEditor = editor?.siteId === siteId ? editor : undefined;
  const [draft, setDraft] = useState<{ siteId: number; level: PlotPrecisionLevel }>();
  const [stratumDraft, setStratumDraft] = useState<{ siteId: number; edits: Record<number, PlotPrecisionSelection> }>();
  const [reviewingSiteId, setReviewingSiteId] = useState<number>();
  const [historyRefreshVersion, setHistoryRefreshVersion] = useState(0);
  const [preview, setPreview] = useState<{ siteId: number; levels: PlotPrecisionLevel[] }>();
  const level = draft?.siteId === siteId ? draft.level : undefined;
  const siteLevel = level ?? settings?.defaultPlotPrecisionLevel;
  const displayedSiteLevel = (!perStratum && level) || settings?.defaultPlotPrecisionLevel;
  const monitoringSettings = settings?.strata.map((stratum) =>
    stratum.settings.find(({ observationType }) => observationType === 'Monitoring')
  );
  const firstMonitoring = monitoringSettings?.[0];
  const countPlots = (setting: NonNullable<typeof firstMonitoring>) =>
    setting.numPermanentPlots + setting.numTemporaryPlots;
  const siteWideCalculation =
    displayedSiteLevel &&
    firstMonitoring &&
    typeof firstMonitoring.expectedPrecision === 'number' &&
    monitoringSettings?.every(
      (setting) =>
        setting?.mode === 'Precision Level' &&
        setting.plotPrecisionLevel === displayedSiteLevel &&
        setting.confidenceLevel === 90 &&
        setting.expectedPrecision === firstMonitoring.expectedPrecision &&
        setting.variability === firstMonitoring.variability &&
        countPlots(setting) === countPlots(firstMonitoring)
    )
      ? strings.formatString(
          strings.AT_X_YOUR_PLANT_DENSITY_ESTIMATE,
          precisionLabels[displayedSiteLevel],
          new Intl.NumberFormat(activeLocale ?? undefined, { style: 'percent' }).format(
            firstMonitoring.expectedPrecision / 100
          ),
          countPlots(firstMonitoring).toLocaleString(activeLocale ?? undefined),
          new Intl.NumberFormat(activeLocale ?? undefined, { style: 'percent', maximumFractionDigits: 1 }).format(
            firstMonitoring.variability / 100
          )
        )
      : undefined;
  const edits = stratumDraft?.siteId === siteId ? stratumDraft.edits : undefined;
  const editedStratum = settings?.strata.find(({ stratumId }) => stratumId === activeEditor?.stratumId);
  const initialSetting = editedStratum && {
    ...editedStratum.settings.find(({ observationType }) => observationType === 'Monitoring'),
    ...edits?.[editedStratum.stratumId]?.setting,
  };
  const stratumChanges = settings?.strata.flatMap(({ stratumId, settings: saved }) => {
    const selection = edits?.[stratumId]?.setting;
    return selection && !saved.every((setting) => matchesStratumDraft(setting, selection))
      ? [{ stratumId, ...selection }]
      : [];
  });
  const visibleEdits =
    perStratum && edits && stratumChanges
      ? Object.fromEntries(stratumChanges.map(({ stratumId }) => [stratumId, edits[stratumId]]))
      : undefined;
  const siteChange: PreviewPlotSettingsApiArg | undefined =
    settings && siteLevel && (siteLevel !== settings.defaultPlotPrecisionLevel || hasOverrides)
      ? {
          id: siteId,
          updatePlotSettingsRequestPayload: {
            defaultPlotPrecisionLevel: siteLevel,
            strata: settings.strata.map(({ stratumId }) => ({
              stratumId,
              mode: 'Precision Level',
              plotPrecisionLevel: siteLevel,
            })),
          },
        }
      : undefined;
  const change: PreviewPlotSettingsApiArg | undefined = perStratum
    ? settings && stratumChanges?.length
      ? {
          id: siteId,
          updatePlotSettingsRequestPayload: {
            defaultPlotPrecisionLevel: settings.defaultPlotPrecisionLevel,
            strata: stratumChanges,
          },
        }
      : undefined
    : siteChange;
  const hasChanges = !!change;
  const changeScope = useCallback(
    (_event: React.ChangeEvent<HTMLInputElement>, value: string) =>
      setScope({ siteId, perStratum: value === 'stratum' }),
    [siteId]
  );
  const openEditor = useCallback(() => setEditor({ siteId }), [siteId]);
  const openStratumEditor = useCallback((stratumId: number) => setEditor({ siteId, stratumId }), [siteId]);
  const closeEditor = useCallback(() => setEditor(undefined), []);
  const previewLevel = useCallback(
    (selected: PlotPrecisionLevel) =>
      setPreview((previous) => {
        const levels = previous?.siteId === siteId ? previous.levels : [];
        return { siteId, levels: levels.includes(selected) ? levels : [...levels, selected] };
      }),
    [siteId]
  );
  const selectPrecision = useCallback(
    (selection: PlotPrecisionSelection) => {
      const stratumId = activeEditor?.stratumId;
      if (stratumId !== undefined) {
        setStratumDraft({ siteId, edits: { ...edits, [stratumId]: selection } });
      } else if (selection.setting.plotPrecisionLevel) {
        setDraft({ siteId, level: selection.setting.plotPrecisionLevel });
      }
      closeEditor();
    },
    [activeEditor, closeEditor, edits, siteId]
  );
  const openReview = useCallback(() => setReviewingSiteId(siteId), [siteId]);
  const closeReview = useCallback(() => setReviewingSiteId(undefined), []);
  const discard = useCallback(() => {
    setScope(undefined);
    setDraft(undefined);
    setStratumDraft(undefined);
    setPreview(undefined);
  }, []);
  const finishSave = useCallback(() => {
    closeReview();
    discard();
    setHistoryRefreshVersion((version) => version + 1);
  }, [closeReview, discard]);

  if (isLoading) {
    return <Page isLoading />;
  }

  if (!canView || !site) {
    return <Navigate replace to={APP_PATHS.OBSERVATIONS} />;
  }

  return (
    <Page
      crumbs={[
        { name: site.name, to: generatePath(APP_PATHS.PLANTING_SITES_VIEW, { plantingSiteId: String(siteId) }) },
      ]}
      title={strings.formatString(strings.ASSIGNED_PLOT_SETTINGS_FOR, site.name)}
      isLoading={!settings && !isError}
      rightComponent={
        canEdit &&
        settings && (
          <Box
            sx={{
              display: 'flex',
              gap: 1,
              justifyContent: 'flex-end',
            }}
          >
            <Button label={strings.CANCEL} onClick={discard} priority='secondary' disabled={!hasChanges} />
            <Button label={strings.SAVE} onClick={openReview} disabled={!hasChanges} />
          </Box>
        )
      }
    >
      <Card flushMobile radius='8px'>
        {settings ? (
          <Box
            sx={{
              display: 'flex',
              flexDirection: 'column',
              gap: 2,
            }}
          >
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 1,
              }}
            >
              <Icon name='info' size='medium' fillColor={theme.palette.TwClrIcnInfo} />
              <Typography>{strings.PRECISION_CONTROLS_HOW_MANY_MONITORING_PLOTS}</Typography>
            </Box>
            <RadioGroup
              role={canEdit ? 'radiogroup' : undefined}
              aria-label={canEdit ? strings.PRECISION : undefined}
              value={perStratum ? 'stratum' : 'site'}
              onChange={canEdit ? changeScope : undefined}
              sx={{ gap: 2 }}
            >
              <Box
                sx={{
                  border: 1,
                  borderColor: 'TwClrBrdrTertiary',
                  borderRadius: 2,
                  padding: 2,
                  position: 'relative',
                  bgcolor: canEdit && !perStratum ? 'TwClrBgSecondary' : undefined,
                }}
              >
                {canEdit ? (
                  <FormControlLabel
                    value='site'
                    control={
                      <Radio
                        slotProps={{ input: { id: `${scopeId}-site`, 'aria-labelledby': `${scopeId}-site-title` } }}
                      />
                    }
                    label={<span id={`${scopeId}-site-title`}>{strings.SITE_WIDE_DEFAULT}</span>}
                  />
                ) : (
                  <Typography
                    component='h2'
                    sx={{
                      fontWeight: 600,
                    }}
                  >
                    {strings.SITE_WIDE_DEFAULT}
                  </Typography>
                )}
                {canEdit && (
                  <Typography>
                    {strings.APPLY_THE_SITE_PRECISION_TO_ALL_STRATA}
                    {!hasOverrides && settings.strata.length > 0 && (
                      <>
                        {' '}
                        {settings.strata.length === 1
                          ? strings.CURRENT_PRECISION_APPLIES_TO_THE_ONLY_STRATUM
                          : strings.formatString(
                              strings.CURRENT_PRECISION_APPLIES_TO_ALL_X_STRATA,
                              settings.strata.length.toLocaleString(activeLocale ?? undefined)
                            )}
                      </>
                    )}
                  </Typography>
                )}
                <Box
                  sx={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    gap: 2,
                  }}
                >
                  {canEdit && (
                    <Typography component='label' htmlFor={`${scopeId}-site`} sx={scopeCardLabelSx}>
                      {site.name}
                    </Typography>
                  )}
                  <PlotPrecisionChip level={(!perStratum && level) || settings.defaultPlotPrecisionLevel} />
                  {canEdit && !perStratum && (
                    <Box
                      sx={{
                        marginInlineStart: 'auto',
                        position: 'relative',
                        zIndex: 1,
                      }}
                    >
                      <Button
                        icon='iconEdit'
                        label={strings.EDIT_PRECISION}
                        onClick={openEditor}
                        priority='secondary'
                      />
                    </Box>
                  )}
                </Box>
                {canEdit && (
                  <Typography
                    color={perStratum ? 'TwClrTxtSecondary' : undefined}
                    sx={{
                      marginTop: 1,
                    }}
                  >
                    {siteWideCalculation && <>{siteWideCalculation} </>}
                    {strings.SELECTING_EDIT_PRECISION_LETS_YOU_CHOOSE_A_DIFFERENT_LEVEL}
                  </Typography>
                )}
              </Box>
              {canEdit && (
                <Box
                  sx={{
                    border: 1,
                    borderColor: 'TwClrBrdrTertiary',
                    borderRadius: 2,
                    padding: 2,
                    position: 'relative',
                    bgcolor: perStratum ? 'TwClrBgSecondary' : undefined,
                  }}
                >
                  <FormControlLabel
                    value='stratum'
                    control={
                      <Radio
                        slotProps={{
                          input: {
                            id: `${scopeId}-stratum`,
                            'aria-labelledby': `${scopeId}-stratum-title`,
                            'aria-describedby': `${scopeId}-stratum-description`,
                          },
                        }}
                      />
                    }
                    label={<span id={`${scopeId}-stratum-title`}>{strings.EDIT_PER_STRATUM}</span>}
                  />
                  <Typography
                    component='label'
                    htmlFor={`${scopeId}-stratum`}
                    id={`${scopeId}-stratum-description`}
                    sx={[
                      {
                        display: 'block',
                      },
                      ...(Array.isArray(scopeCardLabelSx) ? scopeCardLabelSx : [scopeCardLabelSx]),
                    ]}
                  >
                    {strings.SET_PRECISION_INDIVIDUALLY}
                  </Typography>
                  <Box
                    sx={{
                      marginTop: 1,
                      color: perStratum ? undefined : 'TwClrTxtSecondary',
                    }}
                  >
                    <Typography>
                      {strings.formatString(
                        strings.EACH_STRATUM_CAN_HAVE_ITS_OWN_SETTINGS,
                        <strong key='edit'>{strings.EDIT_PRECISION}</strong>
                      )}
                    </Typography>
                    <Box
                      component='ul'
                      sx={{
                        margin: 0,
                        paddingInlineStart: 2.5,
                      }}
                    >
                      <Typography component='li'>{strings.CHOOSE_A_PRECISION_LEVEL_VERY_LOW_TO_VERY_HIGH}</Typography>
                      <Typography component='li'>{strings.ENTER_CUSTOM_VALUES_FOR_CONFIDENCE_LEVEL}</Typography>
                      <Typography component='li'>{strings.SET_THE_NUMBER_OF_PERMANENT_AND_TEMPORARY_PLOTS}</Typography>
                    </Box>
                    <Typography>{strings.OTHER_STRATA_KEEP_THEIR_CURRENT_SETTINGS}</Typography>
                  </Box>
                </Box>
              )}
            </RadioGroup>
            <StratumPlotSettingsTable
              strata={settings.strata}
              drafts={visibleEdits}
              onEdit={canEdit && perStratum ? openStratumEditor : undefined}
              siteDefault={canEdit && !perStratum ? settings.defaultPlotPrecisionLevel : undefined}
            />
            {canEdit && activeEditor && (
              <PlotPrecisionDialog
                siteId={siteId}
                siteName={site.name}
                settings={settings}
                initialLevel={
                  editedStratum
                    ? (initialSetting?.plotPrecisionLevel ?? settings.defaultPlotPrecisionLevel)
                    : (level ?? settings.defaultPlotPrecisionLevel)
                }
                initialSetting={initialSetting}
                stratumId={editedStratum?.stratumId}
                variabilitySnapshot={
                  site.strata?.find(({ id }) => id === editedStratum?.stratumId)?.latestObservationVariability
                }
                onClose={closeEditor}
                onPreviewLevel={previewLevel}
                onSelect={selectPrecision}
              />
            )}
            {canEdit && change && reviewingSiteId === siteId && (
              <PlotPrecisionReview
                change={change}
                siteWideLevel={perStratum ? undefined : siteLevel}
                settings={settings}
                levelsPreviewed={preview?.siteId === siteId ? preview.levels : []}
                onClose={closeReview}
                onSave={finishSave}
              />
            )}
            <PlotSettingsChangeHistory
              key={siteId}
              organizationId={site.organizationId}
              plantingSiteId={siteId}
              refreshVersion={historyRefreshVersion}
              timeZone={site.timeZone}
            />
          </Box>
        ) : (
          <Message body={strings.SOMETHING_WENT_WRONG} priority='critical' type='page' />
        )}
      </Card>
    </Page>
  );
};

export default PlotSettingsView;
