import { type JSX, useCallback, useMemo, useState } from 'react';

import { Box, Collapse, IconButton, Link, Tooltip, Typography, useTheme } from '@mui/material';
import { Badge, Dropdown, DropdownItem, Icon, IconTooltip, Textfield } from '@terraware/web-components';

import EmptyFieldPlaceholder from 'src/components/AcceleratorReports/EmptyFieldPlaceholder';
import IndicatorStatusBadge from 'src/components/AcceleratorReports/IndicatorStatusBadge';
import LifetimeProgressBar from 'src/components/AcceleratorReports/LifetimeProgressBar';
import ReportExportCheckbox, { reportExportUncheckedSx } from 'src/components/AcceleratorReports/ReportExportCheckbox';
import ResetIndicatorModal from 'src/components/AcceleratorReports/ResetIndicatorModal';
import { useAutoCalculatedIndicatorDefinition } from 'src/components/AcceleratorReports/autoCalculatedIndicatorDefinitions';
import { reportExportIndicatorKey } from 'src/components/AcceleratorReports/reportExportSelection';
import {
  ProgressIndicator,
  getIndicatorCumulativeValue,
  indicatorClassLabel,
  reportIndicatorSeverity,
} from 'src/components/AcceleratorReports/utils';
import Button from 'src/components/common/button/Button';
import { SCROLL_ANCHOR } from 'src/hooks/useScrollRestoration';
import { useLocalization } from 'src/providers';
import { formatPrecision } from 'src/utils/numbers';

const TITLE_COLUMN_WIDTH = 300;
const BAR_HEIGHT = 12;
const TICK_OVERHANG = 3;
const TICK_HOVER_WIDTH = 9;

type IndicatorProgressRowProps = {
  allowAutoCalculatedOverrides?: boolean;
  editing?: boolean;
  funderReportView?: boolean;
  indicator: ProgressIndicator;
  onChange?: (id: string, value: unknown) => void;
  printMode?: boolean;
  quarter?: 'Q1' | 'Q2' | 'Q3' | 'Q4';
  isConsoleView?: boolean;
  showLifetimeProgress?: boolean;
  year?: number;
};

const IndicatorProgressRow = ({
  allowAutoCalculatedOverrides,
  editing,
  funderReportView,
  indicator,
  onChange,
  printMode,
  quarter,
  isConsoleView,
  showLifetimeProgress = true,
  year,
}: IndicatorProgressRowProps): JSX.Element => {
  const theme = useTheme();
  const { strings } = useLocalization();
  const [expanded, setExpanded] = useState(false);
  const [resetModalOpened, setResetModalOpened] = useState(false);
  const [overwriting, setOverwriting] = useState(false);

  const isLifetime = indicator.classId === 'Lifetime Cumulative';
  const isYearly = indicator.classId === 'Yearly Cumulative';
  const isCumulative = isLifetime || isYearly;
  const isAutoCalculated = indicator.type === 'autoCalculated';
  const precision = indicator.precision ?? 0;
  const baselineValue = indicator.baseline ?? 0;

  const barOrigin = isLifetime ? baselineValue : 0;
  const targetBehindOrigin = isLifetime && indicator.target !== undefined && indicator.target <= barOrigin;

  const previousYearTotal = isLifetime ? indicator.previousYearCumulativeTotal : undefined;
  const previousYearLabel = year !== undefined ? String(year - 1) : '';

  const enteredValue = isAutoCalculated ? (indicator.overrideValue ?? indicator.systemValue) : indicator.value;

  const autoCalculatedDefinition = useAutoCalculatedIndicatorDefinition();
  const description = isAutoCalculated
    ? autoCalculatedDefinition(indicator.name, indicator.description)
    : indicator.description;

  const currentYearProgress = useMemo(() => {
    const progress = indicator.currentYearProgress ?? [];

    if (enteredValue === undefined || quarter === undefined) {
      return progress;
    }

    const withCurrentQuarter = progress.some((entry) => entry.quarter === quarter)
      ? progress.map((entry) => (entry.quarter === quarter ? { ...entry, value: enteredValue } : entry))
      : [...progress, { quarter, value: enteredValue }];

    return [...withCurrentQuarter].sort((a, b) => a.quarter.localeCompare(b.quarter));
  }, [enteredValue, indicator.currentYearProgress, quarter]);

  const cumulativeValue = useMemo(
    () => getIndicatorCumulativeValue({ ...indicator, value: enteredValue }, currentYearProgress),
    [currentYearProgress, enteredValue, indicator]
  );

  const quarterlyValue = useMemo(
    () => (isCumulative ? currentYearProgress.find((progress) => progress.quarter === quarter)?.value : undefined),
    [currentYearProgress, isCumulative, quarter]
  );

  const { previousYearPercent, segments, targetPercent } = useMemo(() => {
    const total = cumulativeValue ?? 0;
    const target = indicator.target;
    const range = (target ?? total) - barOrigin;

    const toPercent = (value: number) =>
      range <= 0 ? 100 : Math.min(100, Math.max(0, ((value - barOrigin) / range) * 100));

    if (range <= 0) {
      return {
        previousYearPercent: undefined,
        segments: [{ key: 'total', quarter: undefined, startPercent: 0, widthPercent: 100 }],
        targetPercent: 0,
      };
    }

    // the bar opens at the baseline, so earlier years fill the run up to where this year starts
    const carriedIn = Math.max(barOrigin, previousYearTotal ?? barOrigin);
    let runningTotal = carriedIn;

    const barSegments =
      isCumulative && currentYearProgress.length > 0
        ? [
            ...(carriedIn > barOrigin
              ? [{ key: 'carriedIn', quarter: undefined, startPercent: 0, widthPercent: toPercent(carriedIn) }]
              : []),
            ...currentYearProgress.map((progress) => {
              const startPercent = toPercent(runningTotal);
              runningTotal += progress.value;

              return {
                key: progress.quarter,
                quarter: progress.quarter,
                startPercent,
                widthPercent: toPercent(runningTotal) - startPercent,
              };
            }),
          ]
        : [{ key: 'total', quarter: undefined, startPercent: 0, widthPercent: toPercent(total) }];

    return {
      previousYearPercent: previousYearTotal === undefined ? undefined : toPercent(previousYearTotal),
      segments: barSegments,
      targetPercent: target === undefined ? undefined : 100,
    };
  }, [barOrigin, cumulativeValue, currentYearProgress, indicator.target, isCumulative, previousYearTotal]);

  const severity = reportIndicatorSeverity(indicator.status);

  const fillColor = {
    danger: theme.palette.TwClrTxtDanger,
    none: theme.palette.TwClrBaseGray300,
    success: theme.palette.TwClrBgBrand,
    warning: theme.palette.TwClrTxtWarning,
  }[severity];

  const statusColor = {
    danger: theme.palette.TwClrTxtDanger,
    none: theme.palette.TwClrTxtSecondary,
    success: theme.palette.TwClrTxtSuccess,
    warning: theme.palette.TwClrTxtWarning,
  }[severity];

  const targetPercentComplete = useMemo(() => {
    const target = indicator.target;

    if (target === undefined || target <= 0) {
      return undefined;
    }

    const origin = isYearly ? 0 : baselineValue;
    const denominator = target - origin;

    if (denominator <= 0) {
      return undefined;
    }

    if (targetBehindOrigin) {
      return 100;
    }

    return Math.round((((cumulativeValue ?? 0) - origin) / denominator) * 100);
  }, [baselineValue, cumulativeValue, indicator.target, isYearly, targetBehindOrigin]);

  const statusOptions = useMemo<DropdownItem[]>(
    () => [
      { label: strings.ACHIEVED, value: 'Achieved' },
      { label: strings.ON_TRACK, value: 'On-Track' },
      { label: strings.AT_RISK, value: 'At Risk' },
      { label: strings.OFF_TRACK, value: 'Off-Track' },
    ],
    [strings]
  );

  const fieldKey = `${indicator.type ?? 'indicator'}-${indicator.id ?? indicator.name}`.replace(/\s+/g, '-');

  const onToggle = useCallback(() => setExpanded((previous) => !previous), []);

  const openResetModal = useCallback(() => setResetModalOpened(true), []);
  const closeResetModal = useCallback(() => setResetModalOpened(false), []);
  const startOverwriting = useCallback(() => setOverwriting(true), []);

  const hasOverride = indicator.overrideValue !== undefined;

  const canOverwrite = isAutoCalculated && (isConsoleView || allowAutoCalculatedOverrides);
  const valueDisabled = isAutoCalculated && (!canOverwrite || (!hasOverride && !overwriting));

  const onChangeValue = useCallback(
    (value: unknown) => {
      // clearing the box means no progress rather than no value, so it lands as zero
      const parsed = value === '' || value === undefined || value === null ? 0 : Number(value);
      onChange?.(isAutoCalculated ? 'overrideValue' : 'value', parsed);
    },
    [isAutoCalculated, onChange]
  );

  const onReset = useCallback(() => {
    onChange?.('overrideValue', undefined);
    setOverwriting(false);
    closeResetModal();
  }, [closeResetModal, onChange]);

  const targetLabel = useMemo(() => {
    if (year === undefined) {
      return isLifetime ? strings.CUMULATIVE_TARGET : strings.TARGET;
    }

    if (isLifetime) {
      return strings.formatString(strings.X_CUMULATIVE_TARGET, String(year)).toString();
    }

    return isYearly ? strings.formatString(strings.X_TARGET, String(year)).toString() : strings.TARGET;
  }, [isLifetime, isYearly, strings, year]);

  const unitSuffix = indicator.unit ? (
    <Typography
      component='span'
      color={theme.palette.TwClrTxtSecondary}
      sx={{
        fontSize: '14px',
        fontWeight: 400,
      }}
    >
      {` ${indicator.unit}`}
    </Typography>
  ) : null;

  // notes to funder are written in Console for funders to read, so the project view sees neither
  const showProgressNotes = !!isConsoleView || !!funderReportView;

  const projectComments = (
    <>
      <Typography
        sx={{
          fontSize: '14px',
          fontWeight: 600,
        }}
      >
        {strings.PROJECTS_COMMENTS}
      </Typography>

      {indicator.projectsComments ? (
        <Typography
          sx={{
            fontSize: '14px',
          }}
        >
          {indicator.projectsComments}
        </Typography>
      ) : (
        <EmptyFieldPlaceholder text={strings.NO_COMMENTS_ADDED} />
      )}
    </>
  );

  const progressNotes = (
    <>
      <Typography
        sx={{
          fontSize: '14px',
          fontWeight: 600,
        }}
      >
        {strings.PROGRESS_NOTES}
      </Typography>

      {indicator.progressNotes ? (
        <Typography
          sx={{
            fontSize: '14px',
          }}
        >
          {indicator.progressNotes}
        </Typography>
      ) : (
        <EmptyFieldPlaceholder text={strings.NO_NOTES_ADDED} />
      )}
    </>
  );

  return (
    <Box
      className={printMode ? 'print-section' : undefined}
      {...{ [SCROLL_ANCHOR]: fieldKey }}
      sx={[
        {
          borderTop: `1px solid ${theme.palette.TwClrBgTertiary}`,
          padding: theme.spacing(2, 0),
        },
        ...(Array.isArray(reportExportUncheckedSx) ? reportExportUncheckedSx : [reportExportUncheckedSx]),
      ]}
    >
      <Box
        sx={{
          display: 'flex',
        }}
      >
        <Box
          sx={{
            flexShrink: 0,
            paddingRight: theme.spacing(2),
            width: `${TITLE_COLUMN_WIDTH}px`,
          }}
        >
          <Box
            sx={{
              alignItems: 'center',
              display: 'flex',
            }}
          >
            <ReportExportCheckbox indicatorKey={reportExportIndicatorKey(indicator)}>
              <Typography
                component='span'
                sx={{
                  fontSize: '14px',
                  fontWeight: 600,
                  lineHeight: '20px',
                }}
              >
                {indicator.name}
              </Typography>
            </ReportExportCheckbox>

            {description && !printMode && <IconTooltip title={description} />}
          </Box>

          <Box
            sx={{
              columnGap: theme.spacing(1),
              display: 'flex',
              flexWrap: 'wrap',
              marginTop: theme.spacing(1),
              rowGap: 1,
            }}
          >
            {indicator.status && <IndicatorStatusBadge status={indicator.status} />}

            <Badge
              backgroundColor={theme.palette.TwClrBgSecondary}
              borderColor={theme.palette.TwClrBaseGray300}
              label={indicatorClassLabel(indicator.classId, strings)}
              labelColor={theme.palette.TwClrTxtSecondary}
            />

            {isConsoleView && (
              <Box
                sx={{
                  alignItems: 'center',

                  border: `1px solid ${
                    indicator.isPublishable ? theme.palette.TwClrBrdrBrand : theme.palette.TwClrBaseGray300
                  }`,

                  borderRadius: theme.spacing(0.5),
                  display: 'flex',
                  padding: theme.spacing(0.25, 0.75),
                }}
              >
                <Icon
                  fillColor={indicator.isPublishable ? theme.palette.TwClrIcnBrand : theme.palette.TwClrIcnSecondary}
                  name={indicator.isPublishable ? 'iconEye' : 'lock'}
                  size='small'
                />
              </Box>
            )}
          </Box>
        </Box>

        <Box
          sx={{
            flexGrow: 1,
            minWidth: 0,
          }}
        >
          <Box
            sx={{
              marginBottom: theme.spacing(1),
              position: 'relative',
            }}
          >
            <Box
              sx={{
                alignItems: 'baseline',
                columnGap: theme.spacing(1),
                display: 'flex',
              }}
            >
              <Typography
                sx={{
                  fontSize: '20px',
                  fontWeight: 600,
                  lineHeight: '28px',
                }}
              >
                {cumulativeValue !== undefined ? formatPrecision(cumulativeValue, precision) : '--'}
                {cumulativeValue !== undefined && unitSuffix}
              </Typography>

              {quarterlyValue !== undefined && (
                <Typography
                  color={theme.palette.TwClrTxtSecondary}
                  sx={{
                    fontSize: '14px',
                  }}
                >
                  {strings.formatString(
                    strings.X_THIS_QUARTER,
                    `+${formatPrecision(quarterlyValue, precision)}${indicator.unit ? ` ${indicator.unit}` : ''}`
                  )}
                </Typography>
              )}
            </Box>

            <Typography
              color={theme.palette.TwClrTxtSecondary}
              sx={{
                fontSize: '14px',
                position: 'absolute',
                top: 0,
                whiteSpace: 'nowrap',
                right: 0,
              }}
            >
              {indicator.target !== undefined && (
                <>
                  {`${targetLabel} `}
                  <Typography
                    component='span'
                    sx={{
                      fontSize: '14px',
                      fontWeight: 600,
                    }}
                  >
                    {formatPrecision(indicator.target, precision)}
                  </Typography>
                  {unitSuffix}
                </>
              )}
            </Typography>
          </Box>

          {indicator.target === undefined ? (
            <Typography
              color={theme.palette.TwClrTxtSecondary}
              sx={{
                fontSize: '14px',
                fontStyle: 'italic',
              }}
            >
              {strings.NO_TARGET_SET}
            </Typography>
          ) : (
            <Box
              sx={{
                position: 'relative',
              }}
            >
              <Box
                sx={{
                  borderRadius: '4px',
                  height: `${BAR_HEIGHT}px`,
                  overflow: 'hidden',
                  position: 'relative',
                  backgroundColor: theme.palette.TwClrBaseGray100,
                }}
              >
                {segments.map((segment) => (
                  <Box
                    key={segment.key}
                    sx={{
                      backgroundColor: fillColor,
                      height: '100%',
                      left: `${segment.startPercent}%`,
                      position: 'absolute',
                      width: `${segment.widthPercent}%`,
                    }}
                  />
                ))}
              </Box>

              {segments.map((segment) => (
                <Tooltip key={`tick-${segment.key}`} title={printMode ? '' : (segment.quarter ?? '')}>
                  <Box
                    sx={{
                      display: 'flex',
                      height: `${BAR_HEIGHT}px`,
                      justifyContent: 'center',
                      left: `${segment.startPercent + segment.widthPercent}%`,
                      position: 'absolute',
                      top: 0,
                      transform: 'translateX(-50%)',
                      width: `${TICK_HOVER_WIDTH}px`,
                    }}
                  >
                    <Box sx={{ backgroundColor: theme.palette.TwClrBaseWhite, height: '100%', width: '1px' }} />
                  </Box>
                </Tooltip>
              ))}

              {previousYearPercent !== undefined && (
                <Tooltip title={printMode ? '' : previousYearLabel}>
                  <Box
                    sx={{
                      display: 'flex',
                      height: `${BAR_HEIGHT + TICK_OVERHANG * 2}px`,
                      justifyContent: 'center',
                      left: `${previousYearPercent}%`,
                      position: 'absolute',
                      top: `-${TICK_OVERHANG}px`,
                      transform: 'translateX(-50%)',
                      width: `${TICK_HOVER_WIDTH}px`,
                    }}
                  >
                    <Box sx={{ backgroundColor: theme.palette.TwClrBaseBlack, height: '100%', width: '2px' }} />
                  </Box>
                </Tooltip>
              )}

              {targetPercent !== undefined && (
                <Box
                  sx={{
                    backgroundColor: theme.palette.TwClrBaseBlack,
                    height: `${BAR_HEIGHT + TICK_OVERHANG * 2}px`,
                    left: `${targetPercent}%`,
                    position: 'absolute',
                    top: `-${TICK_OVERHANG}px`,
                    transform: 'translateX(-50%)',
                    width: '2px',
                  }}
                />
              )}
            </Box>
          )}

          {targetPercentComplete !== undefined && (expanded || printMode) && (
            <Typography
              color={theme.palette.TwClrTxtSecondary}
              sx={{
                fontSize: '14px',
                marginTop: theme.spacing(1),
              }}
            >
              {strings.formatString(
                isLifetime ? strings.X_OF_YEAR_CUMULATIVE_TARGET : strings.X_OF_YEAR_TARGET,
                <Typography
                  component='span'
                  color={statusColor}
                  key='percent'
                  sx={{
                    fontSize: '14px',
                    fontWeight: 600,
                  }}
                >
                  {`${targetPercentComplete}%`}
                </Typography>
              )}
            </Typography>
          )}

          {isLifetime && showLifetimeProgress && (
            <LifetimeProgressBar
              baseline={indicator.baseline}
              currentProgress={cumulativeValue ?? 0}
              endOfProjectTarget={indicator.endOfProjectTarget}
              previousYearCumulativeTotal={indicator.previousYearCumulativeTotal}
              year={year}
              yearTarget={indicator.target}
            />
          )}
        </Box>

        {!printMode && (
          <Box
            sx={{
              flexShrink: 0,
              paddingLeft: theme.spacing(1),
              width: theme.spacing(7),
            }}
          >
            <IconButton aria-expanded={expanded} aria-label={indicator.name} onClick={onToggle} size='small'>
              <Icon name={expanded ? 'chevronUp' : 'chevronDown'} size='large' />
            </IconButton>
          </Box>
        )}
      </Box>

      {printMode ? (
        <Box
          sx={{
            paddingTop: theme.spacing(2),
          }}
        >
          {showProgressNotes ? progressNotes : projectComments}
        </Box>
      ) : (
        <Collapse in={expanded}>
          {editing ? (
            <Box
              sx={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: theme.spacing(3),
                paddingTop: theme.spacing(2),
              }}
            >
              <Box
                sx={{
                  flex: '1 1 45%',
                  minWidth: 0,
                }}
              >
                <Box
                  sx={{
                    alignItems: 'flex-end',
                    display: 'flex',
                    gap: theme.spacing(1),
                  }}
                >
                  <Box
                    sx={{
                      flexGrow: 1,
                    }}
                  >
                    <Textfield
                      disabled={valueDisabled}
                      id={`value-${fieldKey}`}
                      label={strings.PROGRESS_VALUE}
                      min={0}
                      onChange={onChangeValue}
                      type='number'
                      value={enteredValue ?? ''}
                    />
                  </Box>

                  {canOverwrite &&
                    (valueDisabled ? (
                      <Tooltip title={strings.OVERWRITE_TERRAWARE_TRACKING_DATA}>
                        <Box>
                          <Button
                            icon='iconEdit'
                            onClick={startOverwriting}
                            priority='ghost'
                            size='small'
                            type='passive'
                          />
                        </Box>
                      </Tooltip>
                    ) : (
                      <Button icon='iconUndo' onClick={openResetModal} priority='ghost' size='small' type='passive' />
                    ))}
                </Box>

                {isAutoCalculated && hasOverride && indicator.systemValue !== undefined && (
                  <Typography
                    color={theme.palette.TwClrTxtSecondary}
                    sx={{
                      fontSize: '12px',
                    }}
                  >
                    {strings.formatString(
                      strings.INDICATOR_OVERWRITTEN_ORIGINAL_VALUE,
                      `${formatPrecision(indicator.systemValue, precision)}${indicator.unit ? ` ${indicator.unit}` : ''}`
                    )}
                  </Typography>
                )}
              </Box>

              <Box
                sx={{
                  flex: '1 1 45%',
                  minWidth: 0,
                }}
              >
                <Dropdown
                  fullWidth
                  label={strings.STATUS}
                  onChange={(value: string) => onChange?.('status', value)}
                  options={statusOptions}
                  placeholder={strings.NO_STATUS}
                  selectedValue={indicator.status}
                />
              </Box>

              <Box
                sx={{
                  flex: '1 1 45%',
                  minWidth: 0,
                }}
              >
                <Textfield
                  id={`projectsComments-${fieldKey}`}
                  label={strings.PROJECTS_COMMENTS}
                  onChange={(value: unknown) => onChange?.('projectsComments', value)}
                  preserveNewlines
                  type='textarea'
                  value={indicator.projectsComments ?? ''}
                />
              </Box>

              {isConsoleView && (
                <Box
                  sx={{
                    flex: '1 1 45%',
                    minWidth: 0,
                  }}
                >
                  <Textfield
                    id={`progressNotes-${fieldKey}`}
                    label={strings.NOTES_TO_FUNDER}
                    onChange={(value: unknown) => onChange?.('progressNotes', value)}
                    preserveNewlines
                    type='textarea'
                    value={indicator.progressNotes ?? ''}
                  />

                  <Typography
                    color={theme.palette.TwClrTxtSecondary}
                    sx={{
                      fontSize: '14px',
                    }}
                  >
                    {strings.PROGRESS_NOTES_DESCRIPTION}
                  </Typography>
                </Box>
              )}

              <Box
                sx={{
                  flex: '1 1 45%',
                  minWidth: 0,
                }}
              >
                <Textfield
                  id={`supportingDocumentUrl-${fieldKey}`}
                  label={strings.LINK_TO_SUPPORTING_DOCUMENTS}
                  onChange={(value: unknown) => onChange?.('supportingDocumentUrl', value)}
                  type='text'
                  value={indicator.supportingDocumentUrl ?? ''}
                />
              </Box>
            </Box>
          ) : (
            <Box
              sx={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: theme.spacing(3),
                paddingLeft: funderReportView ? `${TITLE_COLUMN_WIDTH}px` : undefined,
                paddingTop: theme.spacing(2),
              }}
            >
              {!funderReportView && (
                <Box
                  sx={{
                    flex: '1 1 45%',
                    minWidth: 0,
                  }}
                >
                  {projectComments}
                </Box>
              )}

              {showProgressNotes && (
                <Box
                  sx={{
                    flex: funderReportView ? '1 1 100%' : '1 1 45%',
                    minWidth: 0,
                  }}
                >
                  {progressNotes}
                </Box>
              )}

              {!funderReportView && (
                <Box
                  sx={{
                    flexBasis: '100%',
                  }}
                >
                  <Typography
                    sx={{
                      fontSize: '14px',
                      fontWeight: 600,
                    }}
                  >
                    {strings.LINK_TO_SUPPORTING_DOCUMENTS}
                  </Typography>

                  {indicator.supportingDocumentUrl ? (
                    <Link href={indicator.supportingDocumentUrl} rel='noopener noreferrer' target='_blank'>
                      <Typography
                        sx={{
                          fontSize: '14px',
                        }}
                      >
                        {strings.VIEW_DOCUMENTS}
                      </Typography>
                    </Link>
                  ) : (
                    <EmptyFieldPlaceholder text={strings.NO_LINK_ADDED} />
                  )}
                </Box>
              )}
            </Box>
          )}
        </Collapse>
      )}

      {resetModalOpened && <ResetIndicatorModal onClose={closeResetModal} onSubmit={onReset} />}
    </Box>
  );
};

export default IndicatorProgressRow;
