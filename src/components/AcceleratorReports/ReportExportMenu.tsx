import React, { type JSX, useCallback, useMemo } from 'react';

import { DropdownItem } from '@terraware/web-components';

import OptionsMenu from 'src/components/common/OptionsMenu';
import { useLocalization } from 'src/providers';

export type ReportExportMenuProps = {
  disabled?: boolean;
  markIncompleteDisabled?: boolean;
  /** each action is left out of the menu unless the view supports it */
  onExport?: () => void;
  onMarkIncomplete?: () => void;
  onPrint?: () => void;
  onSelectWhatToExport?: () => void;
};

const ReportExportMenu = ({
  disabled,
  markIncompleteDisabled,
  onExport,
  onMarkIncomplete,
  onPrint,
  onSelectWhatToExport,
}: ReportExportMenuProps): JSX.Element => {
  const { strings } = useLocalization();

  const optionItems = useMemo(
    (): DropdownItem[] => [
      ...(onMarkIncomplete
        ? [{ disabled: disabled || markIncompleteDisabled, label: strings.MARK_NOT_COMPLETE, value: 'markIncomplete' }]
        : []),
      ...(onExport
        ? [
            {
              disabled,
              label: strings.EXPORT_CSV,
              value: 'exportCsv',
            },
          ]
        : []),
      ...(onPrint
        ? [
            {
              disabled,
              label: strings.PRINT_REPORT,
              value: 'print',
            },
          ]
        : []),
      ...(onSelectWhatToExport ? [{ disabled, label: strings.SELECT_WHAT_TO_EXPORT, value: 'selectExport' }] : []),
    ],
    [disabled, markIncompleteDisabled, onExport, onMarkIncomplete, onPrint, onSelectWhatToExport, strings]
  );

  const onOptionItemClick = useCallback(
    (optionItem: DropdownItem) => {
      if (optionItem.value === 'exportCsv') {
        onExport?.();
      } else if (optionItem.value === 'print') {
        onPrint?.();
      } else if (optionItem.value === 'markIncomplete') {
        onMarkIncomplete?.();
      } else if (optionItem.value === 'selectExport') {
        onSelectWhatToExport?.();
      }
    },
    [onExport, onMarkIncomplete, onPrint, onSelectWhatToExport]
  );

  return (
    <OptionsMenu
      onOptionItemClick={onOptionItemClick}
      optionItems={optionItems}
      size='medium'
      sx={{ '& .button': { margin: '4px' }, marginLeft: 0 }}
    />
  );
};

export default ReportExportMenu;
