import { ReactNode, createContext, useContext, useId } from 'react';

import { useTheme } from '@mui/material';
import { Checkbox } from '@terraware/web-components';

import { ReportExportSection, ReportExportSelection } from './reportExportSelection';

export const ReportExportContext = createContext<
  | {
      availableSections: ReadonlySet<ReportExportSection>;
      selection: ReportExportSelection;
      progressIsPartial: boolean;
      onSectionChange: (section: ReportExportSection, checked: boolean) => void;
      onIndicatorChange: (key: string, checked: boolean) => void;
    }
  | undefined
>(undefined);
ReportExportContext.displayName = 'ReportExportContext';

export const reportExportDimmedSx = { opacity: 0.45, transition: 'opacity 150ms' };
export const reportExportUncheckedSx = { '&:has(.report-export-unchecked)': reportExportDimmedSx };

export const reportExportUncheckedContentSx = { '&:has(.report-export-unchecked) > * + *': reportExportDimmedSx };

type ReportExportCheckboxProps = { children: ReactNode } & (
  { section: ReportExportSection; indicatorKey?: never } | { indicatorKey: string; section?: never }
);

const ReportExportCheckbox = ({ children, indicatorKey, section }: ReportExportCheckboxProps) => {
  const context = useContext(ReportExportContext);
  const theme = useTheme();
  const id = useId();

  if (!context) {
    return <>{children}</>;
  }

  const { availableSections, onIndicatorChange, onSectionChange, progressIsPartial, selection } = context;
  const selected = section ? selection.sections.has(section) : selection.indicatorKeys.has(indicatorKey);
  const partial = section === 'progress' && progressIsPartial;

  return (
    <Checkbox
      className={selected ? undefined : 'report-export-unchecked'}
      disabled={
        section !== undefined &&
        (!availableSections.has(section) || (section === 'projectHealth' && !selection.indicatorKeys.size))
      }
      id={id}
      indeterminate={partial}
      label={children}
      name={id}
      sx={{
        '&:not(.Mui-checked):not(.MuiCheckbox-indeterminate):not(.Mui-disabled) .MuiSvgIcon-root': {
          fill: theme.palette.text.primary,
        },
      }}
      onChange={(checked) => (section ? onSectionChange(section, checked) : onIndicatorChange(indicatorKey, checked))}
      value={selected && !partial}
    />
  );
};

export default ReportExportCheckbox;
