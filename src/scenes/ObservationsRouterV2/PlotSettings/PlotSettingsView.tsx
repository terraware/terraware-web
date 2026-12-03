import React, { useCallback, useState } from 'react';
import { Navigate, generatePath, useParams } from 'react-router';

import { Box, FormControlLabel, Radio, RadioGroup, Typography } from '@mui/material';
import { Button, Message } from '@terraware/web-components';

import Page from 'src/components/Page';
import Card from 'src/components/common/Card';
import { APP_PATHS } from 'src/constants';
import { useTrackModalAbandonment } from 'src/hooks/useTrackModalAbandonment';
import { useLocalization, useOrganization } from 'src/providers';
import { PreviewPlotSettingsApiArg, useGetPlotSettingsQuery } from 'src/queries/generated/plotSettings';

import PlotPrecisionDialog, { PlotPrecisionSelection } from './PlotPrecisionDialog';
import PlotPrecisionReview from './PlotPrecisionReview';
import StratumPlotSettingsTable, { PlotPrecisionChip, PlotPrecisionLevel } from './StratumPlotSettingsTable';
import usePlotSettingsAccess from './usePlotSettingsAccess';

const PlotSettingsView = () => {
  const { plantingSiteId } = useParams<{ plantingSiteId: string }>();
  const siteId = Number(plantingSiteId);
  const { site, canView, isLoading } = usePlotSettingsAccess(siteId);
  const { currentData: settings, isError } = useGetPlotSettingsQuery(siteId, { skip: !canView });
  const { strings } = useLocalization();
  const { selectedOrganization } = useOrganization();
  const [perStratumSiteId, setPerStratumSiteId] = useState<number>();
  const perStratum = perStratumSiteId === siteId;
  const [editor, setEditor] = useState<{ siteId: number; stratumId?: number }>();
  const activeEditor = editor?.siteId === siteId ? editor : undefined;
  const [draft, setDraft] = useState<{ siteId: number; level: PlotPrecisionLevel }>();
  const [stratumDraft, setStratumDraft] = useState<{ siteId: number; edits: Record<number, PlotPrecisionSelection> }>();
  const [reviewingSiteId, setReviewingSiteId] = useState<number>();
  const level = draft?.siteId === siteId ? draft.level : undefined;
  const edits = stratumDraft?.siteId === siteId ? stratumDraft.edits : undefined;
  const editedStratum = settings?.strata.find(({ stratumId }) => stratumId === activeEditor?.stratumId);
  const stratumChanges = settings?.strata.flatMap(({ stratumId, settings: saved }) => {
    const selection = edits?.[stratumId]?.setting;
    return selection &&
      !saved.every(
        (setting) => setting.mode === selection.mode && setting.plotPrecisionLevel === selection.plotPrecisionLevel
      )
      ? [{ stratumId, ...selection }]
      : [];
  });
  const siteChange: PreviewPlotSettingsApiArg | undefined =
    settings && level
      ? {
          id: siteId,
          updatePlotSettingsRequestPayload: {
            defaultPlotPrecisionLevel: level,
            strata: settings.strata.map(({ stratumId }) => ({
              stratumId,
              mode: 'Precision Level',
              plotPrecisionLevel: level,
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
  const hasSiteChanges =
    !!settings &&
    level !== undefined &&
    (level !== settings.defaultPlotPrecisionLevel ||
      settings.strata.some((stratum) =>
        stratum.settings.some((setting) => setting.mode !== 'Precision Level' || setting.plotPrecisionLevel !== level)
      ));
  const hasChanges = perStratum ? !!change : hasSiteChanges;
  const changeScope = useCallback(
    (_event: React.ChangeEvent<HTMLInputElement>, value: string) =>
      setPerStratumSiteId(value === 'stratum' ? siteId : undefined),
    [siteId]
  );
  const openEditor = useCallback(() => setEditor({ siteId }), [siteId]);
  const openStratumEditor = useCallback((stratumId: number) => setEditor({ siteId, stratumId }), [siteId]);
  const closeEditor = useCallback(() => setEditor(undefined), []);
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
    setDraft(undefined);
    setStratumDraft(undefined);
  }, []);
  const canEdit =
    canView &&
    selectedOrganization?.id === site?.organizationId &&
    (selectedOrganization?.role === 'Admin' || selectedOrganization?.role === 'Owner');
  const markSubmitted = useTrackModalAbandonment(
    'plot_precision_edit',
    canEdit && (!!activeEditor || hasSiteChanges || !!stratumChanges?.length)
  );
  const finishSave = useCallback(() => {
    markSubmitted();
    closeReview();
    discard();
  }, [closeReview, discard, markSubmitted]);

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
          <Box display='flex' gap={1} justifyContent='flex-end'>
            <Button label={strings.CANCEL} onClick={discard} priority='secondary' disabled={!hasChanges} />
            <Button label={strings.SAVE} onClick={openReview} disabled={!hasChanges} />
          </Box>
        )
      }
    >
      <Card flushMobile radius='8px'>
        {settings ? (
          <Box display='flex' flexDirection='column' gap={2}>
            <Message body={strings.PRECISION_CONTROLS_HOW_MANY_MONITORING_PLOTS} priority='info' type='page' />
            <RadioGroup
              aria-label={strings.PRECISION}
              value={perStratum ? 'stratum' : 'site'}
              onChange={changeScope}
              sx={{ gap: 2 }}
            >
              <Box
                border={1}
                borderColor='TwClrBrdrTertiary'
                borderRadius={2}
                padding={2}
                bgcolor={canEdit && !perStratum ? 'TwClrBgSecondary' : undefined}
              >
                {canEdit ? (
                  <FormControlLabel value='site' control={<Radio />} label={strings.SITE_WIDE_DEFAULT} />
                ) : (
                  <Typography component='h2' fontWeight={600}>
                    {strings.SITE_WIDE_DEFAULT}
                  </Typography>
                )}
                <Box display='flex' flexWrap='wrap' alignItems='center' gap={2}>
                  {canEdit && <Typography>{site.name}</Typography>}
                  <PlotPrecisionChip level={(!perStratum && level) || settings.defaultPlotPrecisionLevel} />
                  {canEdit && (
                    <Box marginInlineStart='auto'>
                      <Button
                        icon='iconEdit'
                        label={strings.EDIT_PRECISION}
                        onClick={openEditor}
                        priority='secondary'
                        disabled={perStratum}
                      />
                    </Box>
                  )}
                </Box>
              </Box>
              {canEdit && (
                <Box
                  border={1}
                  borderColor='TwClrBrdrTertiary'
                  borderRadius={2}
                  padding={2}
                  bgcolor={perStratum ? 'TwClrBgSecondary' : undefined}
                >
                  <FormControlLabel value='stratum' control={<Radio />} label={strings.EDIT_PER_STRATUM} />
                  <Typography>{strings.SET_PRECISION_INDIVIDUALLY}</Typography>
                </Box>
              )}
            </RadioGroup>
            <StratumPlotSettingsTable
              strata={settings.strata}
              drafts={perStratum ? edits : undefined}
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
                    ? (edits?.[editedStratum.stratumId]?.setting.plotPrecisionLevel ??
                      editedStratum.settings.find(({ observationType }) => observationType === 'Monitoring')
                        ?.plotPrecisionLevel ??
                      settings.defaultPlotPrecisionLevel)
                    : (level ?? settings.defaultPlotPrecisionLevel)
                }
                stratumId={editedStratum?.stratumId}
                onClose={closeEditor}
                onSelect={selectPrecision}
              />
            )}
            {canEdit && change && reviewingSiteId === siteId && (
              <PlotPrecisionReview
                change={change}
                siteWideLevel={perStratum ? undefined : level}
                settings={settings}
                onClose={closeReview}
                onSave={finishSave}
              />
            )}
          </Box>
        ) : (
          <Message body={strings.SOMETHING_WENT_WRONG} priority='critical' type='page' />
        )}
      </Card>
    </Page>
  );
};

export default PlotSettingsView;
